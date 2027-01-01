import asyncio
import re

import structlog
from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage
from langchain_core.runnables import Runnable
from langchain_groq import ChatGroq

from app.prompts.workflows.planner_prompt import (DECIDER_PROMPT,
                                                  planner_prompt_parser)
from app.schemas.workflows.planner_schema import Plan, PlannerOutput, Step
from app.services.gemini import gemini_llm
from app.services.workflows.planner.action_tree import Node
from app.utils.config import settings
from app.utils.rate_limiters.llm import GroqRateLimitExceeded, get_groq_guard
from app.utils.token_estimator import tokens_from_string

logger = structlog.get_logger(__name__)

PLANNER_MODEL = "qwen/qwen3.8-27b"
PLANNER_MAX_TOKENS = 512
PLAN_SAMPLES = 3
PLAN_TEMPERATURE = 0.7

THINK_BLOCK = re.compile(r"<think>.*?</think>", re.DOTALL)

planner_fallback_llm = gemini_llm(max_tokens=PLANNER_MAX_TOKENS)


def groq_llm(temperature: float) -> Runnable:
    # Fallback with Gemini
    return ChatGroq(
        api_key=settings.GROQ_API_KEY,
        model=PLANNER_MODEL,
        max_tokens=PLANNER_MAX_TOKENS,
        temperature=temperature,
        max_retries=0,
    ).with_fallbacks([planner_fallback_llm])


planner_llm = groq_llm(PLAN_TEMPERATURE)
decider_llm = groq_llm(0)

planner_parser = planner_prompt_parser()[1]


def to_plan(output: PlannerOutput) -> Plan:
    return Plan(
        steps=[
            Step(
                step_id=step.step_id,
                plan=step.plan,
                agent_name=step.agent_name,
                agent_input={"task": step.task} if step.task else {},
                depends_on=step.depends_on,
            )
            for step in output.steps
        ]
    )


async def generate(llm: Runnable, messages: list[BaseMessage]) -> str:
    try:
        await get_groq_guard().acquire(
            model=PLANNER_MODEL,
            input_tokens=tokens_from_string(
                "\n".join(str(message.content) for message in messages)
            ),
            max_output_tokens=PLANNER_MAX_TOKENS,
        )
    except GroqRateLimitExceeded as exc:
        logger.warning(
            "Groq limit hit, planning with Gemini",
            model=exc.model,
            retry_after_seconds=exc.retry_after_seconds,
        )
        llm = planner_fallback_llm

    output = await llm.ainvoke(messages)
    return output.text


async def sample_plan(messages: list[BaseMessage]) -> Plan:
    return to_plan(planner_parser.parse(await generate(planner_llm, messages)))


async def sample_plans(messages: list[BaseMessage]) -> list[Plan]:
    results = await asyncio.gather(
        *(sample_plan(messages) for _ in range(PLAN_SAMPLES)),
        return_exceptions=True,
    )
    plans = [result for result in results if isinstance(result, Plan)]

    if not plans:
        raise results[0]
    if len(plans) < len(results):
        logger.warning(
            "Dropped failed plan samples",
            errors=[str(r) for r in results if not isinstance(r, Plan)],
        )
    return plans


def describe(step: Step) -> str:
    task = step.agent_input.get("task") or "None"
    return f"{step.agent_name or 'No agent'}: {step.plan} Task: {task}"


async def pick_option(
    path: list[Step],
    options: list[Node | None],
    request_context: str,
    query: str,
) -> Node | None:
    chosen = "\n".join(f"{s.step_id}. {describe(s)}" for s in path) or "None"
    numbered = "\n".join(
        f"{i}. {describe(o.step) if o else 'Finish the plan here.'}"
        for i, o in enumerate(options, start=1)
    )
    messages = [
        SystemMessage(content=f"{DECIDER_PROMPT}\n\n{request_context}"),
        HumanMessage(
            content=(
                f"User request:\n{query}\n\n"
                f"Chosen steps:\n{chosen}\n\n"
                f"Options:\n{numbered}"
            )
        ),
    ]

    answer = re.search(
        r"\d+", THINK_BLOCK.sub("", await generate(decider_llm, messages))
    )
    index = int(answer.group()) - 1 if answer else 0

    # most sampled on miss
    return options[index] if 0 <= index < len(options) else options[0]
