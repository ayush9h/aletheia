import asyncio
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from langfuse import Langfuse, get_client

from app.api.agents import agent_router
from app.api.analytics import analytics_router
from app.api.chats import chat_router
from app.api.connectors import connector_router
from app.api.health import health_router
from app.api.markets import markets_router
from app.api.sessions import session_router
from app.api.user_settings import user_router
from app.db_service.db import engine
from app.services.gemini import set_gemini_limiter
from app.services.ticker_search import keep_index_fresh
from app.utils import create_redis_client, setup_logging, shutdown_logging
from app.utils.config import settings
from app.utils.rate_limiters import (
    GroqGuard,
    GroqModelLimit,
    LangSearchGuard,
    LangSearchLimit,
    RedisSlidingWindowLimiter,
    TinyFishGuard,
    TinyFishLimit,
    set_groq_guard,
    set_langsearch_guard,
    set_tinyfish_guard,
)

logger = structlog.get_logger(__name__)
origins = [
    "*",
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging()
    logger.info("application starting and redis init", status="startup")

    redis_client = create_redis_client()
    await redis_client.ping()

    app.state.redis = redis_client
    Langfuse(
        public_key=settings.LANGFUSE_PUBLIC_KEY,
        secret_key=settings.LANGFUSE_SECRET_KEY,
        host=settings.LANGFUSE_BASE_URL,
    )
    langfuse_client = get_client()
    auth_ok = langfuse_client.auth_check()
    logger.info("langfuse auth check", status="startup", auth_ok=auth_ok)

    app.state.langfuse = langfuse_client
    rate_limiter = RedisSlidingWindowLimiter(
        redis=redis_client,  # type: ignore
        key_prefix="agent-api:rate-limit",
    )

    logger.info("groq guard init", status="startup")
    groq_guard = GroqGuard(
        limiter=rate_limiter,
        organization_id=settings.GROQ_ORG_ID,
        model_limits={
            "llama-3.1-8b-instant": GroqModelLimit(
                rpm=settings.GROQ_META_RPM, tpm=settings.GROQ_META_TPM
            ),
            "qwen/qwen3.8-27b": GroqModelLimit(
                rpm=settings.GROQ_META_RPM, tpm=settings.GROQ_META_TPM
            ),
            "openai/gpt-oss-120b": GroqModelLimit(
                rpm=settings.GROQ_OPENAI_RPM, tpm=settings.GROQ_OPENAI_TPM
            ),
            "openai/gpt-oss-20b": GroqModelLimit(
                rpm=settings.GROQ_OPENAI_RPM, tpm=settings.GROQ_OPENAI_TPM
            ),
        },
    )

    logger.info("tinyfish guard init", status="startup")
    tinyfish_guard = TinyFishGuard(
        limiter=rate_limiter,
        model_limits={
            "search": TinyFishLimit(rpm=settings.TINYFISH_SEARCH_RPM),
        },
    )

    logger.info("langsearch guard init", status="startup")
    langsearch_guard = LangSearchGuard(
        limiter=rate_limiter,
        model_limits={
            "search": LangSearchLimit(rpm=settings.LANGSEARCH_RPM),
        },
    )

    app.state.rate_limiter = rate_limiter
    app.state.groq_guard = groq_guard
    app.state.tinyfish_guard = tinyfish_guard
    app.state.langsearch_guard = langsearch_guard

    set_groq_guard(groq_guard)
    set_tinyfish_guard(tinyfish_guard)
    set_gemini_limiter(rate_limiter)
    set_langsearch_guard(langsearch_guard)

    ticker_index_task = asyncio.create_task(keep_index_fresh(redis_client))

    try:
        yield
    finally:
        ticker_index_task.cancel()
        shutdown_logging()
        set_groq_guard(None)
        set_tinyfish_guard(None)
        set_gemini_limiter(None)
        set_langsearch_guard(None)

        await redis_client.aclose()
        await engine.dispose()


app = FastAPI(lifespan=lifespan)


app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(chat_router)
app.include_router(user_router)
app.include_router(session_router)
app.include_router(connector_router)
app.include_router(analytics_router)
app.include_router(agent_router)
app.include_router(health_router)
app.include_router(markets_router)
