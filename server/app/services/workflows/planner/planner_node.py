import json
from datetime import UTC, datetime

import structlog
from langchain_core.messages import SystemMessage

from app.prompts.workflows.planner_prompt import planner_prompt_parser
from app.schemas.workflows.planner_schema import Plan, Step
from app.services.agent_state import AgentState
from app.services.agents import AGENT_REGISTRY
from app.services.workflows.planner.action_tree import (build_tree, decide,
                                                        renumber)
from app.services.workflows.planner.sampling import pick_option, sample_plans

logger = structlog.get_logger(__name__)

planner_prompt = planner_prompt_parser()[0]

PLANNER_SYSTEM_PROMPT = planner_prompt.format(
    agents=json.dumps(
        [
            {
                "name": agent.name,
                "description": agent.description,
            }
            for agent in AGENT_REGISTRY.values()
        ]
    ),
)


def add_missing_agents(plan: Plan, required: list[str], task: str) -> None:
    planned = {step.agent_name for step in plan.steps}
    missing = [name for name in required if name not in planned]

    if not missing:
        return

    plan.steps = [step for step in plan.steps if step.agent_name]
    first_id = max((step.step_id for step in plan.steps), default=0) + 1

    for step_id, name in enumerate(missing, start=first_id):
        plan.steps.append(
            Step(
                step_id=step_id,
                plan=f"Use {AGENT_REGISTRY[name].label} for this request.",
                agent_name=name,
                agent_input={"task": task},
            )
        )


async def planner_node(
    state: AgentState,
) -> AgentState:
    user_input = state.get("user_input", [])

    if not user_input:
        raise ValueError("Planner received empty user_input.")

    user_message = user_input[-1]
    query = str(user_message.content)

    # Client input reaches the prompt, so keep only names we registered
    required_agents = [
        name
        for name in dict.fromkeys(state.get("tools") or [])
        if name in AGENT_REGISTRY
    ]

    memory_context = state.get(
        "memory_context",
        "",
    )

    request_context = (
        f"Today's date: {datetime.now(UTC):%d %B %Y}\n\n"
        f"Relevant Memory:\n{memory_context or 'None'}\n\n"
        f"Required Agents:\n{json.dumps(required_agents)}"
    )

    messages = [
        SystemMessage(
            content=PLANNER_SYSTEM_PROMPT,
        ),
        SystemMessage(
            content=request_context,
        ),
        user_message,
    ]

    plans = await sample_plans(messages)

    steps = await decide(
        build_tree(plans),
        [],
        lambda path, options: pick_option(path, options, request_context, query),
    )

    # no grounded path
    generated_plan = Plan(steps=renumber(plans[0]) if steps is None else steps)

    # The LLM can skip the prompt rule, so a user's selection is enforced here
    add_missing_agents(generated_plan, required_agents, query)

    logger.info(
        "Generated execution plan",
        plan=generated_plan.model_dump(),
        samples=len(plans),
    )

    state["plan"] = generated_plan

    return state
