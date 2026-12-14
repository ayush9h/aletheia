import re
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field

from app.schemas.workflows.planner_schema import Plan, Step
from app.services.agents import AGENT_REGISTRY

EVIDENCE_REF = re.compile(r"#E(\d+)")


@dataclass
class Node:
    step: Step | None = None
    visits: int = 0
    ends: int = 0
    children: dict[tuple, "Node"] = field(default_factory=dict)


Choose = Callable[[list[Step], list[Node | None]], Awaitable[Node | None]]


def renumber(plan: Plan) -> list[Step]:
    ids = {step.step_id: i for i, step in enumerate(plan.steps, start=1)}
    steps = []
    for step in plan.steps:
        agent_input = dict(step.agent_input)
        if "task" in agent_input:
            agent_input["task"] = EVIDENCE_REF.sub(
                lambda m: f"#E{ids.get(int(m.group(1)), 0)}", agent_input["task"]
            )
        steps.append(
            step.model_copy(
                update={
                    "step_id": ids[step.step_id],
                    "depends_on": [ids.get(d, 0) for d in step.depends_on],
                    "agent_input": agent_input,
                }
            )
        )
    return steps


def build_tree(plans: list[Plan]) -> Node:
    root = Node()
    for plan in plans:
        node = root
        node.visits += 1
        for step in renumber(plan):
            key = (step.agent_name, tuple(step.depends_on))
            node = node.children.setdefault(key, Node(step=step))
            node.visits += 1
        node.ends += 1
    return root


def is_grounded(step: Step, depth: int) -> bool:
    known_agent = step.agent_name is None or step.agent_name in AGENT_REGISTRY
    return known_agent and all(1 <= d < depth for d in step.depends_on)


async def decide(node: Node, path: list[Step], choose: Choose) -> list[Step] | None:
    depth = len(path) + 1
    options: list[Node | None] = sorted(
        (c for c in node.children.values() if is_grounded(c.step, depth)),
        key=lambda c: -c.visits,
    )
    if node.ends:
        options.append(None)

    while options:
        pick = options[0] if len(options) == 1 else await choose(path, options)
        options.remove(pick)
        if pick is None:
            return path
        # backtrack on dead end
        found = await decide(pick, [*path, pick.step], choose)
        if found is not None:
            return found
    return None
