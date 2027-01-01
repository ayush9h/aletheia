from unittest.mock import AsyncMock

import pytest

from app.schemas.workflows.planner_schema import Plan, Step
from app.services.workflows.planner.action_tree import (build_tree, decide,
                                                        renumber)


def plan(*steps: tuple) -> Plan:
    return Plan(
        steps=[
            Step(
                step_id=sid,
                plan=f"Use {agent}.",
                agent_name=agent,
                agent_input={"task": task},
                depends_on=deps,
            )
            for sid, agent, task, deps in steps
        ]
    )


def test_renumber_remaps_ids_deps_and_evidence() -> None:
    steps = renumber(
        plan(
            (5, "web_search_agent", "Search.", []), (9, "gmail_agent", "Send #E5.", [5])
        )
    )

    assert [s.step_id for s in steps] == [1, 2]
    assert steps[1].depends_on == [1]
    assert steps[1].agent_input["task"] == "Send #E1."


def test_build_tree_merges_shared_prefix() -> None:
    root = build_tree(
        [
            plan((1, "web_search_agent", "Search.", [])),
            plan(
                (1, "web_search_agent", "Look up.", []),
                (2, "gmail_agent", "Mail #E1.", [1]),
            ),
        ]
    )

    assert len(root.children) == 1
    search = next(iter(root.children.values()))
    assert search.visits == 2
    assert search.ends == 1
    assert search.step.agent_input["task"] == "Search."
    assert len(search.children) == 1


@pytest.mark.asyncio
async def test_decide_follows_single_path_without_llm() -> None:
    choose = AsyncMock()
    root = build_tree([plan((1, "github_agent", "List repos.", []))] * 3)

    steps = await decide(root, [], choose)

    assert [s.agent_name for s in steps] == ["github_agent"]
    choose.assert_not_awaited()


@pytest.mark.asyncio
async def test_decide_asks_llm_at_branch() -> None:
    root = build_tree(
        [
            plan((1, "github_agent", "List repos.", [])),
            plan((1, "web_search_agent", "Search.", [])),
        ]
    )
    choose = AsyncMock(side_effect=lambda path, options: options[1])

    steps = await decide(root, [], choose)

    assert [s.agent_name for s in steps] == ["web_search_agent"]


@pytest.mark.asyncio
async def test_decide_backtracks_past_ungrounded_steps() -> None:
    root = build_tree(
        [
            plan((1, "web_search_agent", "Search.", []), (2, "fake_agent", "Do.", [1])),
            plan((1, "github_agent", "List repos.", [])),
        ]
    )
    choose = AsyncMock(side_effect=lambda path, options: options[0])

    steps = await decide(root, [], choose)

    assert [s.agent_name for s in steps] == ["github_agent"]


@pytest.mark.asyncio
async def test_decide_returns_none_when_nothing_grounded() -> None:
    root = build_tree([plan((1, "fake_agent", "Do.", []))])

    assert await decide(root, [], AsyncMock()) is None
