import structlog
from langchain_core.messages import BaseMessage, SystemMessage
from langchain_groq.chat_models import ChatGroq
from langgraph.graph.state import END, START, StateGraph

from app.services.agent_state import AgentState
from app.services.gemini import gemini_llm
from app.services.workflows.executor_node import executor_node
from app.services.workflows.memory_retrieval import (memory_retrieve,
                                                     memory_store,
                                                     route_memory_retrieve,
                                                     route_memory_store)
from app.services.workflows.planner_node import planner_node
from app.services.workflows.session_title import (generate_session_title,
                                                  route_session_title)
from app.utils.config import settings
from app.utils.rate_limiters.llm import GroqRateLimitExceeded, get_groq_guard
from app.utils.token_estimator import tokens_from_string

logger = structlog.getLogger(__name__)


# str(list) escapes newlines, which flattens markdown tables onto one line
def format_tool_results(results: list[dict]) -> str:
    return "\n\n".join(
        f"Step {r['step_id']} ({r['agent_name']}, {r['status']}):\n"
        f"{r.get('result') or r.get('error') or 'No output.'}"
        for r in results
    )


async def consolidator(
    state: AgentState,
) -> dict:
    model_name = state.get(
        "user_model",
        "qwen/qwen3.8-27b",
    )

    user_input = state.get("user_input", [])

    user_message = user_input[-1]
    preference = state.get("user_preference")

    if preference:
        user_custom_instruction = (
            getattr(
                preference,
                "userCustomInstruction",
                "",
            )
            or ""
        )

        user_hobbies = (
            getattr(
                preference,
                "userHobbies",
                "",
            )
            or ""
        )

        nickname = (
            getattr(
                preference,
                "nickname",
                "",
            )
            or ""
        )

        occupation = (
            getattr(
                preference,
                "occupation",
                "",
            )
            or ""
        )
    else:
        user_custom_instruction = ""
        user_hobbies = ""
        nickname = ""
        occupation = ""

    pref_block = f"""
User Custom Instruction:
{user_custom_instruction or "None"}

User Hobbies:
{user_hobbies or "None"}

User Nickname:
{nickname or "None"}

User Occupation:
{occupation or "None"}

Relevant Memory (earlier exchanges with this user):
{state.get("memory_context") or "None"}
""".strip()

    tool_results = state.get(
        "tool_results",
        [],
    )

    tool_results_block = (
        "Results from executed plan:\n"
        f"{format_tool_results(tool_results) if tool_results else 'No tool results.'}\n\n"
        "Copy any ```chart block from the results into your answer unchanged.\n"
        "Answer in Markdown. Write a table as a real multi-line Markdown table, "
        "never inside backticks or a code block. Write links as [title](url)."
    )

    full_messages: list[BaseMessage] = [
        SystemMessage(
            content=pref_block,
        ),
        SystemMessage(
            content=tool_results_block,
        ),
        user_message,
    ]

    groq_guard = get_groq_guard()

    input_tokens = tokens_from_string(
        "\n".join(str(message.content) for message in full_messages)
    )

    tpm = groq_guard.model_limits[model_name].tpm
    max_output_tokens = max(
        min(tpm // 2, tpm - input_tokens - 1),
        1,
    )

    fallback_llm = gemini_llm(max_tokens=max_output_tokens, streaming=True)

    try:
        await groq_guard.acquire(
            model=model_name,
            input_tokens=input_tokens,
            max_output_tokens=max_output_tokens,
        )
        # No Groq retries: a 429 goes straight to Gemini instead of waiting it out
        llm = ChatGroq(
            api_key=settings.GROQ_API_KEY,
            model=model_name,
            reasoning_effort=None,
            streaming=True,
            max_tokens=max_output_tokens,
            max_retries=0,
        ).with_fallbacks([fallback_llm])

    except GroqRateLimitExceeded as exc:
        logger.warning(
            "Groq limit hit, answering with Gemini",
            model=exc.model,
            retry_after_seconds=exc.retry_after_seconds,
        )
        llm = fallback_llm

    final_message = await llm.ainvoke(full_messages)

    if not isinstance(final_message, BaseMessage):
        raise TypeError(
            f"Orchestrator final response is not a BaseMessage: {type(final_message)}"
        )

    # .text flattens Gemini's list-of-blocks content into a string
    response_content = final_message.text

    usage_metadata = getattr(final_message, "usage_metadata", None) or {}
    total_tokens = usage_metadata.get("total_tokens", 0)

    response_metadata = getattr(final_message, "response_metadata", None) or {}
    token_usage = response_metadata.get("token_usage", {}) or {}
    duration = float(token_usage.get("total_time", 0.0) or 0.0)

    return {
        "reasoning_kwargs": final_message.additional_kwargs.get(
            "reasoning_content", ""
        ),
        "response_content": response_content,
        "tokens_consumed": int(total_tokens or 0),
        "duration": duration,
        "user_input": [final_message],
    }


def route_after_executor(state: AgentState) -> str:
    if state.get("email_drafts"):
        return route_session_title(state)
    return "consolidator"


builder = StateGraph(AgentState)

builder.add_node("memory_retriever", memory_retrieve)
builder.add_node("planner_node", planner_node)
builder.add_node("consolidator", consolidator)
builder.add_node("generate_session_title", generate_session_title)
builder.add_node("executor_node", executor_node)
builder.add_node("memory_store", memory_store)

builder.add_conditional_edges(
    START,
    route_memory_retrieve,
    {
        "memory_retriever": "memory_retriever",
        "planner_node": "planner_node",
        "consolidator": "consolidator",
    },
)

builder.add_edge(
    "memory_retriever",
    "planner_node",
)

builder.add_edge(
    "planner_node",
    "executor_node",
)

builder.add_conditional_edges(
    "executor_node",
    route_after_executor,
    {
        "consolidator": "consolidator",
        "generate_session_title": "generate_session_title",
        "memory_store": "memory_store",
        "__end__": END,
    },
)

builder.add_conditional_edges(
    "consolidator",
    route_session_title,
    {
        "generate_session_title": "generate_session_title",
        "memory_store": "memory_store",
        "__end__": END,
    },
)

builder.add_conditional_edges(
    "generate_session_title",
    route_memory_store,
    {
        "memory_store": "memory_store",
        "__end__": END,
    },
)

builder.add_edge(
    "memory_store",
    END,
)

graph = builder.compile()
