import asyncio
from typing import Literal

from langchain.tools import tool

from app.services.agents.web_search.schema import WebSearchSchema

from .langsearch import langsearch_web_search
from .tinyfish import tinyfish_web_search


@tool(
    "web_search",
    description="Search the public web for current information.",
    args_schema=WebSearchSchema,
)
async def web_search(
    domains: list[str] | None,
    query: str,
    topic: Literal["general", "news", "finance"],
) -> str:
    # Both providers run in parallel; each tool already turns its failures into text.
    tinyfish, langsearch = await asyncio.gather(
        tinyfish_web_search.ainvoke(
            {"domains": domains, "query": query, "topic": topic}
        ),
        langsearch_web_search.ainvoke({"query": query}),
    )
    return f"## TinyFish results\n\n{tinyfish}\n\n## LangSearch results\n\n{langsearch}"
