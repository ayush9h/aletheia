import structlog
from fastapi import APIRouter, Depends, HTTPException
from redis.asyncio import Redis

from app.services.markets import (QUOTES_TTL_SECONDS, SUMMARY_TTL_SECONDS,
                                  cached, load_markets, load_movers,
                                  load_summary)
from app.utils.core.dependencies import get_redis
from app.utils.rate_limiters.endpoints.markets import markets_rate_limit

logger = structlog.get_logger(__name__)

markets_router = APIRouter(prefix="/v1")


@markets_router.get(
    "/markets",
    tags=["Markets"],
    description="Get Indian market indices, Bitcoin and the watchlist",
)
async def get_markets(
    _: None = Depends(markets_rate_limit),
    redis: Redis = Depends(get_redis),
):
    try:
        return await cached(redis, "markets:quotes", QUOTES_TTL_SECONDS, load_markets)
    except Exception as e:
        logger.exception("Failed to fetch market quotes")
        raise HTTPException(status_code=503, detail="Unable to fetch market data") from e


@markets_router.get(
    "/markets/movers",
    tags=["Markets"],
    description="Get the NSE sector heatmap, top gainers, losers and most active stocks",
)
async def get_market_movers(
    _: None = Depends(markets_rate_limit),
    redis: Redis = Depends(get_redis),
):
    try:
        return await cached(redis, "markets:movers", QUOTES_TTL_SECONDS, load_movers)
    except Exception as e:
        logger.exception("Failed to fetch market movers")
        raise HTTPException(status_code=503, detail="Unable to fetch market movers") from e


@markets_router.get(
    "/markets/summary",
    tags=["Markets"],
    description="Get today's Indian market headlines",
)
async def get_market_summary(
    _: None = Depends(markets_rate_limit),
    redis: Redis = Depends(get_redis),
):
    try:
        return await cached(redis, "markets:summary", SUMMARY_TTL_SECONDS, load_summary)
    except Exception as e:
        logger.exception("Failed to fetch market summary")
        raise HTTPException(status_code=503, detail="Unable to fetch market summary") from e
