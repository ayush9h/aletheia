from fastapi import Depends, HTTPException, status
from throttled.asyncio import RateLimiterType, Throttled, store

from app.utils.config import settings
from app.utils.core.security import current_user_id

MARKETS_RATE_LIMIT = "60/m"


markets_throttle = Throttled(
    using=RateLimiterType.TOKEN_BUCKET.value,
    quota=MARKETS_RATE_LIMIT,
    timeout=-1,
    store=store.RedisStore(
        server=settings.REDIS_URL,
        options={},
    ),
    key_prefix="aletheia:rate-limit",
)


async def markets_rate_limit(user_id: str = Depends(current_user_id)) -> None:
    result = await markets_throttle.limit(f"markets:user:{user_id}")

    if result.limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many market requests. Please try again later.",
        )
