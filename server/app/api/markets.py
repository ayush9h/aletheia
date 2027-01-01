from functools import partial
from typing import Annotated

import structlog
from fastapi import APIRouter, Depends, HTTPException, Path, Query
from redis.asyncio import Redis
from sqlalchemy.exc import DatabaseError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import delete, select

from app.db_service.db import get_session
from app.db_service.models import UserWatchlist
from app.services.markets import (MAX_WATCHLIST, QUOTES_TTL_SECONDS,
                                  SUMMARY_TTL_SECONDS, Region, cached,
                                  load_markets, load_movers, load_quote,
                                  load_search, load_summary, load_watchlist)
from app.services.ticker_search import suggest
from app.utils.core.dependencies import get_redis
from app.utils.core.security import current_user_id
from app.utils.rate_limiters.endpoints.markets import (
    market_search_rate_limit, markets_rate_limit)

logger = structlog.get_logger(__name__)

markets_router = APIRouter(prefix="/v1")

Symbol = Annotated[str, Path(pattern=r"^[A-Z0-9.&^=-]{1,20}$")]


@markets_router.get(
    "/markets",
    tags=["Markets"],
    description="Get Indian and US market indices, Bitcoin and popular crypto",
)
async def get_markets(
    _: None = Depends(markets_rate_limit),
    redis: Redis = Depends(get_redis),
):
    try:
        return await cached(redis, "markets:quotes", QUOTES_TTL_SECONDS, load_markets)
    except Exception as e:
        logger.exception("Failed to fetch market quotes")
        raise HTTPException(
            status_code=503, detail="Unable to fetch market data"
        ) from e


@markets_router.get(
    "/markets/movers",
    tags=["Markets"],
    description="Get a region's sector heatmap, top gainers, losers and most active stocks",
)
async def get_market_movers(
    _: None = Depends(markets_rate_limit),
    redis: Redis = Depends(get_redis),
    region: Region = "in",
):
    try:
        return await cached(
            redis,
            f"markets:movers:{region}",
            QUOTES_TTL_SECONDS,
            partial(load_movers, region),
        )
    except Exception as e:
        logger.exception("Failed to fetch market movers")
        raise HTTPException(
            status_code=503, detail="Unable to fetch market movers"
        ) from e


@markets_router.get(
    "/markets/summary",
    tags=["Markets"],
    description="Get today's market headlines for a region",
)
async def get_market_summary(
    _: None = Depends(markets_rate_limit),
    redis: Redis = Depends(get_redis),
    region: Region = "in",
):
    try:
        return await cached(
            redis,
            f"markets:summary:{region}",
            SUMMARY_TTL_SECONDS,
            partial(load_summary, region),
        )
    except Exception as e:
        logger.exception("Failed to fetch market summary")
        raise HTTPException(
            status_code=503, detail="Unable to fetch market summary"
        ) from e


@markets_router.get(
    "/markets/search",
    tags=["Markets"],
    description="Search Indian and US stocks, ETFs and crypto by name or ticker",
)
async def search_markets(
    q: Annotated[str, Query(min_length=1, max_length=50)],
    _: None = Depends(market_search_rate_limit),
    redis: Redis = Depends(get_redis),
):
    if matches := suggest(q):
        return {"results": matches}

    query = q.strip().lower()
    try:
        return await cached(
            redis,
            f"markets:search:{query}",
            SUMMARY_TTL_SECONDS,
            partial(load_search, query),
        )
    except Exception as e:
        logger.exception("Failed to search markets")
        raise HTTPException(status_code=503, detail="Unable to search markets") from e


async def watched_symbols(session: AsyncSession, user_id: str) -> list[str]:
    result = await session.execute(
        select(UserWatchlist.symbol)
        .where(UserWatchlist.user_id == user_id)
        .order_by(UserWatchlist.created_at)
    )
    return list(result.scalars().all())


@markets_router.get(
    "/markets/watchlist",
    tags=["Markets"],
    description="Get the user's watchlist quotes and a region's suggested stocks",
)
async def get_watchlist(
    user_id: str = Depends(current_user_id),
    _: None = Depends(markets_rate_limit),
    redis: Redis = Depends(get_redis),
    session: AsyncSession = Depends(get_session),
    region: Region = "in",
):
    try:
        watched = await watched_symbols(session, user_id)
        await session.close()
        return await load_watchlist(redis, watched, region)
    except Exception as e:
        logger.exception("Failed to fetch watchlist", user_id=user_id)
        raise HTTPException(status_code=503, detail="Unable to fetch watchlist") from e


@markets_router.put(
    "/markets/watchlist/{symbol}",
    tags=["Markets"],
    description="Add a symbol to the user's watchlist and return its quote",
)
async def add_to_watchlist(
    symbol: Symbol,
    user_id: str = Depends(current_user_id),
    _: None = Depends(markets_rate_limit),
    redis: Redis = Depends(get_redis),
    session: AsyncSession = Depends(get_session),
):
    try:
        quote = await load_quote(redis, symbol)
    except KeyError as e:
        raise HTTPException(status_code=404, detail="Symbol not found") from e
    except Exception as e:
        logger.exception("Failed to fetch quote", symbol=symbol)
        raise HTTPException(
            status_code=503, detail="Unable to fetch market data"
        ) from e

    try:
        watched = await watched_symbols(session, user_id)
        if symbol in watched:
            return quote
        if len(watched) >= MAX_WATCHLIST:
            raise HTTPException(status_code=409, detail="Watchlist is full")
        session.add(UserWatchlist(user_id=user_id, symbol=symbol))
        await session.commit()
        return quote
    except DatabaseError as e:
        await session.rollback()
        logger.exception("Failed to update watchlist", user_id=user_id)
        raise HTTPException(status_code=500, detail="Unable to update watchlist") from e


@markets_router.delete(
    "/markets/watchlist/{symbol}",
    tags=["Markets"],
    description="Remove a symbol from the user's watchlist",
    status_code=204,
)
async def remove_from_watchlist(
    symbol: Symbol,
    user_id: str = Depends(current_user_id),
    _: None = Depends(markets_rate_limit),
    session: AsyncSession = Depends(get_session),
) -> None:
    try:
        await session.execute(
            delete(UserWatchlist).where(
                UserWatchlist.user_id == user_id, UserWatchlist.symbol == symbol
            )
        )
        await session.commit()
    except DatabaseError as e:
        await session.rollback()
        logger.exception("Failed to update watchlist", user_id=user_id)
        raise HTTPException(status_code=500, detail="Unable to update watchlist") from e
