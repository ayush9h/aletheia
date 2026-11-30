from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from langchain_core.messages import AIMessage, HumanMessage

from app.services.workflows.orch import consolidator


@pytest.fixture(autouse=True)
def mock_gemini():
    with patch("app.services.workflows.orch.gemini_llm") as mock:
        yield mock


@pytest.fixture
def base_state():
    return {
        "user_input": [
            HumanMessage(content="What is Python?"),
        ],
        "user_model": "qwen/qwen3.8-27b",
        "user_id": "user-123",
        "session_id": "session-123",
    }


@pytest.mark.asyncio
@patch("app.services.workflows.orch.ChatGroq")
@patch("app.services.workflows.orch.get_groq_guard")
@patch("app.services.workflows.orch.tokens_from_string")
async def test_consolidator_success(
    mock_tokens,
    mock_get_guard,
    mock_chat_groq,
    base_state,
):
    guard = MagicMock()
    guard.model_limits.__getitem__.return_value.tpm = 8000
    guard.acquire = AsyncMock()
    mock_get_guard.return_value = guard

    mock_tokens.return_value = 25

    final_message = AIMessage(
        content="Python is a programming language.",
        additional_kwargs={
            "reasoning_content": "The user asked for an explanation.",
        },
    )
    final_message.usage_metadata = {
        "total_tokens": 100,
    }
    final_message.response_metadata = {
        "token_usage": {
            "total_time": 1.5,
        }
    }

    llm = MagicMock()
    llm.ainvoke = AsyncMock(return_value=final_message)
    mock_chat_groq.return_value.with_fallbacks.return_value = llm

    result = await consolidator(base_state)

    assert result["response_content"] == ("Python is a programming language.")
    assert result["reasoning_kwargs"] == ("The user asked for an explanation.")
    assert result["tokens_consumed"] == 100
    assert result["duration"] == 1.5
    assert result["user_input"] == [final_message]

    mock_tokens.assert_called_once()

    guard.acquire.assert_awaited_once_with(
        model="qwen/qwen3.8-27b",
        input_tokens=25,
        max_output_tokens=4000,
    )

    mock_chat_groq.assert_called_once_with(
        api_key=mock_chat_groq.call_args.kwargs["api_key"],
        model="qwen/qwen3.8-27b",
        reasoning_effort=None,
        streaming=True,
        max_tokens=4000,
        max_retries=0,
    )

    llm.ainvoke.assert_awaited_once()


@pytest.mark.asyncio
@patch("app.services.workflows.orch.ChatGroq")
@patch("app.services.workflows.orch.get_groq_guard")
@patch("app.services.workflows.orch.tokens_from_string")
async def test_consolidator_with_user_preferences(
    mock_tokens,
    mock_get_guard,
    mock_chat_groq,
    base_state,
):
    preference = MagicMock()
    preference.userCustomInstruction = "Be concise"
    preference.userHobbies = "AI"
    preference.nickname = "Alex"
    preference.occupation = "Developer"

    base_state["user_preference"] = preference
    base_state["tool_results"] = [
        {
            "step_id": 1,
            "agent_name": "web_search_agent",
            "status": "success",
            "result": "| Title |\n|---|\n| Search result |",
        },
        {
            "step_id": 2,
            "agent_name": "github_agent",
            "status": "failed",
            "result": None,
            "error": "Not connected",
        },
    ]

    guard = MagicMock()
    guard.model_limits.__getitem__.return_value.tpm = 8000
    guard.acquire = AsyncMock()
    mock_get_guard.return_value = guard

    mock_tokens.return_value = 50

    final_message = AIMessage(
        content="Response",
    )

    llm = MagicMock()
    llm.ainvoke = AsyncMock(return_value=final_message)
    mock_chat_groq.return_value.with_fallbacks.return_value = llm

    result = await consolidator(base_state)

    assert result["response_content"] == "Response"

    messages = llm.ainvoke.call_args.args[0]

    assert "```chart" in messages[0].content
    assert "Be concise" in messages[1].content
    assert "AI" in messages[1].content
    assert "Alex" in messages[1].content
    assert "Developer" in messages[1].content
    assert "| Title |\n|---|\n| Search result |" in messages[2].content
    assert "Not connected" in messages[2].content


@pytest.mark.asyncio
@patch("app.services.workflows.orch.ChatGroq")
@patch("app.services.workflows.orch.get_groq_guard")
@patch("app.services.workflows.orch.tokens_from_string")
async def test_consolidator_empty_preferences_and_tools(
    mock_tokens,
    mock_get_guard,
    mock_chat_groq,
    base_state,
):
    guard = MagicMock()
    guard.model_limits.__getitem__.return_value.tpm = 8000
    guard.acquire = AsyncMock()
    mock_get_guard.return_value = guard

    mock_tokens.return_value = 10

    final_message = AIMessage(
        content="Response",
    )

    llm = MagicMock()
    llm.ainvoke = AsyncMock(return_value=final_message)
    mock_chat_groq.return_value.with_fallbacks.return_value = llm

    await consolidator(base_state)

    messages = llm.ainvoke.call_args.args[0]

    assert "You are Aletheia" in messages[0].content
    assert "None" in messages[1].content
    assert "No tool results." in messages[2].content


@pytest.mark.asyncio
@patch("app.services.workflows.orch.ChatGroq")
@patch("app.services.workflows.orch.get_groq_guard")
@patch("app.services.workflows.orch.tokens_from_string")
async def test_consolidator_includes_memory_context(
    mock_tokens,
    mock_get_guard,
    mock_chat_groq,
    base_state,
):
    guard = MagicMock()
    guard.model_limits.__getitem__.return_value.tpm = 8000
    guard.acquire = AsyncMock()
    mock_get_guard.return_value = guard

    mock_tokens.return_value = 10

    llm = MagicMock()
    llm.ainvoke = AsyncMock(return_value=AIMessage(content="Response"))
    mock_chat_groq.return_value.with_fallbacks.return_value = llm

    base_state["memory_context"] = "User: What is Python? (context:Programming)"

    await consolidator(base_state)

    messages = llm.ainvoke.call_args.args[0]

    assert "User: What is Python?" in messages[1].content


@pytest.mark.asyncio
@patch("app.services.workflows.orch.get_groq_guard")
async def test_consolidator_rate_limit_falls_back_to_gemini(
    mock_get_guard, mock_gemini, base_state
):
    from app.utils.rate_limiters.llm import GroqRateLimitExceeded

    guard = MagicMock()
    guard.model_limits.__getitem__.return_value.tpm = 8000

    error = GroqRateLimitExceeded(
        model="qwen/qwen3.8-27b",
        retry_after_seconds=30,
    )

    guard.acquire = AsyncMock(side_effect=error)
    mock_get_guard.return_value = guard

    mock_gemini.return_value.ainvoke = AsyncMock(
        return_value=AIMessage(content="From Gemini")
    )

    result = await consolidator(base_state)

    assert result["response_content"] == "From Gemini"

    guard.acquire.assert_awaited_once()


@pytest.mark.asyncio
@patch("app.services.workflows.orch.ChatGroq")
@patch("app.services.workflows.orch.get_groq_guard")
@patch("app.services.workflows.orch.tokens_from_string")
async def test_consolidator_non_base_message(
    mock_tokens,
    mock_get_guard,
    mock_chat_groq,
    base_state,
):
    guard = MagicMock()
    guard.model_limits.__getitem__.return_value.tpm = 8000
    guard.acquire = AsyncMock()
    mock_get_guard.return_value = guard

    mock_tokens.return_value = 10

    llm = MagicMock()
    llm.ainvoke = AsyncMock(return_value="invalid response")
    mock_chat_groq.return_value.with_fallbacks.return_value = llm

    with pytest.raises(
        TypeError,
        match="Orchestrator final response is not a BaseMessage",
    ):
        await consolidator(base_state)


@pytest.mark.asyncio
@patch("app.services.workflows.orch.ChatGroq")
@patch("app.services.workflows.orch.get_groq_guard")
@patch("app.services.workflows.orch.tokens_from_string")
async def test_consolidator_non_string_content(
    mock_tokens,
    mock_get_guard,
    mock_chat_groq,
    base_state,
):
    guard = MagicMock()
    guard.model_limits.__getitem__.return_value.tpm = 8000
    guard.acquire = AsyncMock()
    mock_get_guard.return_value = guard

    mock_tokens.return_value = 10

    final_message = AIMessage(
        content=[
            {"type": "text", "text": "Generated response"},
        ],
    )

    llm = MagicMock()
    llm.ainvoke = AsyncMock(return_value=final_message)
    mock_chat_groq.return_value.with_fallbacks.return_value = llm

    result = await consolidator(base_state)

    assert result["response_content"] == "Generated response"


@pytest.mark.asyncio
@patch("app.services.workflows.orch.ChatGroq")
@patch("app.services.workflows.orch.get_groq_guard")
@patch("app.services.workflows.orch.tokens_from_string")
async def test_consolidator_missing_usage_metadata(
    mock_tokens,
    mock_get_guard,
    mock_chat_groq,
    base_state,
):
    guard = MagicMock()
    guard.model_limits.__getitem__.return_value.tpm = 8000
    guard.acquire = AsyncMock()
    mock_get_guard.return_value = guard

    mock_tokens.return_value = 10

    final_message = AIMessage(
        content="Response",
    )

    llm = MagicMock()
    llm.ainvoke = AsyncMock(return_value=final_message)
    mock_chat_groq.return_value.with_fallbacks.return_value = llm

    result = await consolidator(base_state)

    assert result["response_content"] == "Response"
    assert result["tokens_consumed"] == 0
    assert result["duration"] == 0.0
    assert result["reasoning_kwargs"] == ""
