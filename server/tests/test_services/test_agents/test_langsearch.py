from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.agents.web_search.tools.langsearch import \
    langsearch_web_search
from app.services.agents.web_search.tools.web_search import web_search


@pytest.mark.asyncio
@patch("app.services.agents.web_search.tools.langsearch.httpx.AsyncClient")
@patch("app.services.agents.web_search.tools.langsearch.get_langsearch_guard")
async def test_langsearch_web_search(mock_get_guard, mock_client_cls) -> None:
    mock_get_guard.return_value.acquire = AsyncMock()
    client = MagicMock()
    response = MagicMock()
    response.json.return_value = {
        "data": {
            "webPages": {
                "value": [
                    {
                        "name": "A",
                        "url": "https://a.com",
                        "snippet": "snip",
                        "summary": "sum",
                    },
                    {"name": "B", "url": "https://b.com", "snippet": "only snip"},
                ]
            }
        }
    }
    client.post = AsyncMock(return_value=response)
    mock_client_cls.return_value.__aenter__.return_value = client

    result = await langsearch_web_search.ainvoke({"query": "q"})

    assert result == (
        "Title: A\nURL: https://a.com\nContent: sum\n\n"
        "Title: B\nURL: https://b.com\nContent: only snip"
    )
    assert client.post.call_args.kwargs["json"] == {
        "query": "q",
        "count": 5,
        "summary": True,
    }
    assert "*" not in client.post.call_args.kwargs["headers"]["Authorization"]


@pytest.mark.asyncio
@patch("app.services.agents.web_search.tools.langsearch.get_langsearch_guard")
async def test_langsearch_web_search_failure(mock_get_guard) -> None:
    mock_get_guard.return_value.acquire = AsyncMock(side_effect=RuntimeError("boom"))

    result = await langsearch_web_search.ainvoke({"query": "q"})

    assert result == "Error: LangSearch web search failed. Please try again."


@pytest.mark.asyncio
@patch("app.services.agents.web_search.tools.web_search.langsearch_web_search")
@patch("app.services.agents.web_search.tools.web_search.tinyfish_web_search")
async def test_web_search_uses_both_providers(mock_tinyfish, mock_langsearch) -> None:
    mock_tinyfish.ainvoke = AsyncMock(return_value="tf")
    mock_langsearch.ainvoke = AsyncMock(return_value="ls")

    result = await web_search.ainvoke({"domains": None, "query": "q", "topic": "news"})

    assert result == "## TinyFish results\n\ntf\n\n## LangSearch results\n\nls"
    mock_tinyfish.ainvoke.assert_awaited_once_with(
        {"domains": None, "query": "q", "topic": "news"}
    )
    mock_langsearch.ainvoke.assert_awaited_once_with({"query": "q"})
