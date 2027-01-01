from __future__ import annotations

from dataclasses import dataclass

from app.utils.rate_limiters.core import (RateLimitPolicy,
                                          RedisSlidingWindowLimiter)


@dataclass(frozen=True)
class LangSearchLimit:
    rpm: int


class LangSearchLimitExceeded(Exception):
    def __init__(self, message: str = "Langsearch Limit exceeded") -> None:
        super().__init__(message)


class LangSearchGuard:
    def __init__(
        self,
        *,
        limiter: RedisSlidingWindowLimiter,
        model_limits: dict[str, LangSearchLimit],
    ) -> None:
        self.limiter = limiter
        self.model_limits = model_limits

    async def acquire(
        self,
        *,
        langsearch_exec_type: str,
        credit_usage_by_type: int = 1,
        project_id: str = "default",
    ) -> None:
        limit = self.model_limits.get(langsearch_exec_type)

        if limit is None:
            raise ValueError(
                f"No rate limit configured for execution type '{langsearch_exec_type}'"
            )

        if credit_usage_by_type > limit.rpm:
            raise ValueError(
                f"Request requires {credit_usage_by_type} credits, "
                f"but '{langsearch_exec_type}' has an RPM limit of {limit.rpm}"
            )

        decision = await self.limiter.acquire(
            group=f"langsearch:{project_id}:{langsearch_exec_type}",
            policies=[
                RateLimitPolicy(
                    name="rpm",
                    limit=limit.rpm,
                    window_seconds=60,
                    cost=credit_usage_by_type,
                ),
            ],
        )

        if not decision.allowed:
            raise LangSearchLimitExceeded(
                f"Rate limit exceeded for LangSearch '{langsearch_exec_type}' operation."
            )


_guard: LangSearchGuard | None = None


def set_langsearch_guard(
    guard: LangSearchGuard | None,
) -> None:
    global _guard
    _guard = guard


def get_langsearch_guard() -> LangSearchGuard:
    if _guard is None:
        raise RuntimeError("Langsearch guard has not been initialized")

    return _guard
