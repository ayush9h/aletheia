import httpx
import structlog
from langchain.tools import tool

from app.utils.config import settings
from app.utils.rate_limiters.langsearch import (LangSearchLimitExceeded,
                                                get_langsearch_guard)

logger = structlog.get_logger(__name__)

LANGSEARCH_URL = "https://api.langsearch.com/v1/web-search"
MAX_SEARCH_RESULTS = 5


async def fetch_langsearch_results(query: str) -> list[dict]:
    await get_langsearch_guard().acquire(
        langsearch_exec_type="search", credit_usage_by_type=1
    )
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            LANGSEARCH_URL,
            json={"query": query, "count": MAX_SEARCH_RESULTS, "summary": True},
            headers={
                "Authorization": f"Bearer {settings.LANGSEARCH_API_KEY.get_secret_value()}"
            },
        )
        response.raise_for_status()
        data = response.json().get("data") or {}
        return (data.get("webPages") or {}).get("value") or []


@tool(
    "langsearch_web_search",
    description="Search the public web for current information through LangSearch.",
)
async def langsearch_web_search(query: str) -> str:
    try:
        results = await fetch_langsearch_results(query)
    except LangSearchLimitExceeded:
        return "Error: LangSearch rate limit exceeded. Please try again in a minute."
    except Exception:
        logger.exception("LangSearch search failed", query=query)
        return "Error: LangSearch web search failed. Please try again."

    contents = [
        f"Title: {r.get('name', '')}\nURL: {r.get('url', '')}\n"
        f"Content: {r.get('summary') or r.get('snippet', '')}"
        for r in results[:MAX_SEARCH_RESULTS]
    ]
    if not contents:
        return "No search results found."

    return "\n\n".join(contents)
