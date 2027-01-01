import asyncio
import re
from collections import defaultdict
from datetime import date, datetime, timezone
from itertools import chain
from typing import NamedTuple

import structlog
import yfinance as yf
from redis.asyncio import Redis
from sqlalchemy import Date, cast, func
from sqlmodel import select
from yfinance import EquityQuery, ETFQuery

from app.db_service.db import async_session_maker
from app.db_service.models import UserWatchlist
from app.services.markets import MAX_SEARCH_RESULTS, cached

logger = structlog.get_logger(__name__)

PAGE_SIZE = 250
SOURCES = (
    (EquityQuery("eq", ["exchange", "NSI"]), "intradaymarketcap", 5000),
    (EquityQuery("eq", ["exchange", "BSE"]), "intradaymarketcap", 7500),
    (
        EquityQuery("is-in", ["exchange", "NMS", "NYQ", "NGM", "NCM", "ASE"]),
        "intradaymarketcap",
        7500,
    ),
    (ETFQuery("eq", ["region", "us"]), "fundnetassets", 1000),
)
CRYPTO_SCREENER = "all_cryptocurrencies_us"
CORPUS_TTL_SECONDS = 24 * 60 * 60
REBUILD_SECONDS = 60 * 60
RETRY_SECONDS = 5 * 60
MAX_KEY_LENGTH = 50
SIZE_WEIGHT = 10
RANK_HALVING_POSITION = 100
STAR_HALF_LIFE_DAYS = 7


class Entry(NamedTuple):
    key: str
    score: float
    symbol: str
    name: str


class Node(NamedTuple):
    top: list[Entry]
    children: dict[str, "Node"]


class TickerIndex(NamedTuple):
    root: Node
    tickers: dict[str, list[Entry]]


_index: TickerIndex | None = None


def normalize(text: str) -> str:
    return " ".join(re.sub(r"[.,'’()]", "", text.lower()).split())


def top_k(entries: list[Entry]) -> list[Entry]:
    best: dict[str, Entry] = {}
    for entry in sorted(entries, key=lambda entry: -entry.score):
        best.setdefault(entry.symbol, entry)
        if len(best) == MAX_SEARCH_RESULTS:
            break
    return list(best.values())


def build_node(entries: list[Entry], depth: int = 0) -> Node:
    if len(entries) <= MAX_SEARCH_RESULTS:
        return Node(entries, {})
    ending = []
    groups = defaultdict(list)
    for entry in entries:
        if len(entry.key) == depth:
            ending.append(entry)
        else:
            groups[entry.key[depth]].append(entry)
    children = {char: build_node(group, depth + 1) for char, group in groups.items()}
    return Node(
        top_k([*ending, *chain.from_iterable(c.top for c in children.values())]),
        children,
    )


def build_index(listings: list[list], stars: dict[str, float]) -> TickerIndex:
    entries = []
    tickers = defaultdict(list)
    for symbol, name, size_rank in listings:
        score = SIZE_WEIGHT * size_rank + stars.get(symbol, 0)
        words = normalize(name).split()
        keys = {normalize(symbol)} | {
            " ".join(words[start:])[:MAX_KEY_LENGTH] for start in range(len(words))
        }
        entries += [Entry(key, score, symbol, name) for key in keys]
        ticker = re.sub(r"(\.NS|\.BO|-USD)$", "", symbol)
        tickers[normalize(ticker)].append(Entry(ticker, score, symbol, name))
    return TickerIndex(
        build_node(entries),
        {ticker: top_k(matches) for ticker, matches in tickers.items()},
    )


def search_index(index: TickerIndex, query: str) -> list[dict]:
    prefix = normalize(query)
    if not prefix:
        return []
    node = index.root
    for char in prefix:
        if not node.children:
            break
        node = node.children.get(char)
        if node is None:
            return []
    matches = top_k([entry for entry in node.top if entry.key.startswith(prefix)])
    ranked = {
        entry.symbol: entry.name for entry in [*index.tickers.get(prefix, []), *matches]
    }
    return [{"symbol": symbol, "name": name} for symbol, name in ranked.items()][
        :MAX_SEARCH_RESULTS
    ]


def suggest(query: str) -> list[dict]:
    return search_index(_index, query) if _index else []


def rank_by_size(quotes: list[dict]) -> list[list]:
    return [
        [
            quote["symbol"],
            quote.get("longName") or quote.get("shortName") or quote["symbol"],
            round(1 / (1 + position / RANK_HALVING_POSITION), 4),
        ]
        for position, quote in enumerate(quotes)
    ]


async def load_source(
    query: EquityQuery | ETFQuery, sort_field: str, limit: int
) -> list[list]:
    quotes: list[dict] = []
    total = limit
    while len(quotes) < min(total, limit):
        page = await asyncio.to_thread(
            yf.screen,
            query,
            offset=len(quotes),
            size=PAGE_SIZE,
            sortField=sort_field,
            sortAsc=False,
        )
        if not page["quotes"]:
            break
        total = page["total"]
        quotes += page["quotes"]
    return rank_by_size(quotes)


async def load_crypto() -> list[list]:
    page = await asyncio.to_thread(yf.screen, CRYPTO_SCREENER, count=PAGE_SIZE)
    return rank_by_size(
        [quote for quote in page["quotes"] if quote["symbol"].endswith("-USD")]
    )


async def load_corpus() -> dict:
    sources = await asyncio.gather(
        *(load_source(*source) for source in SOURCES), load_crypto()
    )
    return {"listings": list(chain.from_iterable(sources))}


def decayed_stars(rows: list[tuple[str, date, int]], today: date) -> dict[str, float]:
    stars: dict[str, float] = defaultdict(float)
    for symbol, day, count in rows:
        stars[symbol] += count * 0.5 ** ((today - day).days / STAR_HALF_LIFE_DAYS)
    return stars


async def load_stars() -> dict[str, float]:
    day = cast(UserWatchlist.created_at, Date)
    async with async_session_maker() as session:
        result = await session.execute(
            select(UserWatchlist.symbol, day, func.count()).group_by(
                UserWatchlist.symbol, day
            )
        )
    return decayed_stars(result.all(), datetime.now(timezone.utc).date())


async def rebuild_index(redis: Redis) -> None:
    global _index
    corpus = await cached(redis, "markets:corpus", CORPUS_TTL_SECONDS, load_corpus)
    stars = await load_stars()
    _index = await asyncio.to_thread(build_index, corpus["listings"], stars)
    logger.info("Ticker index rebuilt", listings=len(corpus["listings"]))


async def keep_index_fresh(redis: Redis) -> None:
    while True:
        try:
            await rebuild_index(redis)
            delay = REBUILD_SECONDS
        except Exception:
            logger.exception("Failed to rebuild ticker index")
            delay = RETRY_SECONDS
        await asyncio.sleep(delay)
