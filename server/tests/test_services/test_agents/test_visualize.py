import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from pydantic import ValidationError

from app.schemas.agents.chart_schema import ChartOutput
from app.services.agents.visualize.agent import create_visualize_agent


def chart(**overrides) -> ChartOutput:
    fields = {
        "type": "bar",
        "title": "Task status",
        "x_label": "status",
        "series": ["count"],
        "rows": [{"label": "Done", "values": [3]}, {"label": "2024", "values": [1]}],
        "takeaway": "Most tasks are done.",
    }
    return ChartOutput(**(fields | overrides))


def spec_from(markdown: str) -> dict:
    return json.loads(markdown.split("```chart\n")[1].split("\n```")[0])


def test_to_markdown_builds_client_chart_spec() -> None:
    markdown = chart().to_markdown()

    assert spec_from(markdown) == {
        "type": "bar",
        "title": "Task status",
        "xKey": "status",
        "series": ["count"],
        "data": [{"status": "Done", "count": 3}, {"status": "2024", "count": 1}],
    }
    assert markdown.endswith("Most tasks are done.")


def test_scatter_numeric_labels_become_numbers() -> None:
    markdown = chart(
        type="scatter",
        rows=[{"label": "1", "values": [10]}, {"label": "2.5", "values": [20]}],
    ).to_markdown()

    assert [row["status"] for row in spec_from(markdown)["data"]] == [1.0, 2.5]


def test_rows_must_match_series() -> None:
    with pytest.raises(ValidationError):
        chart(series=["a", "b"])


@pytest.mark.asyncio
@patch("app.services.agents.visualize.agent.gemini_llm")
async def test_agent_returns_chart_block(mock_gemini: MagicMock) -> None:
    llm = MagicMock()
    structured = llm.with_structured_output.return_value.with_fallbacks.return_value
    structured.ainvoke = AsyncMock(return_value=chart())

    agent = create_visualize_agent(llm)
    response = await agent.ainvoke(
        {"messages": [{"role": "user", "content": "Chart these"}]}
    )

    assert response["messages"][-1].text.startswith("```chart\n")
    llm.with_structured_output.assert_called_once_with(ChartOutput)
