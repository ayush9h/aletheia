import asyncio
import json
from collections.abc import Awaitable, Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Literal
from urllib.parse import urlparse

import pandas as pd
import yfinance as yf
from redis.asyncio import Redis
from yfinance import EquityQuery

from app.services.agents.web_search.tools.tinyfish import fetch_search_results

Region = Literal["in", "us"]

REGIONS = {
    "in": {"^NSEI": "NIFTY 50", "^BSESN": "S&P BSE Sensex", "^NSEBANK": "Nifty Bank"},
    "us": {"^GSPC": "S&P 500", "^DJI": "Dow Jones", "^IXIC": "Nasdaq"},
}
BITCOIN = "BTC-USD"
CRYPTO = {
    "BTC-USD": "Bitcoin",
    "ETH-USD": "Ethereum",
    "SOL-USD": "Solana",
    "XRP-USD": "XRP",
}
SECTORS = (
    "Financial Services",
    "Technology",
    "Energy",
    "Consumer Cyclical",
    "Consumer Defensive",
    "Industrials",
    "Basic Materials",
    "Healthcare",
    "Communication Services",
    "Utilities",
    "Real Estate",
)
MOVERS = {
    "gainers": ("percentchange", False),
    "losers": ("percentchange", True),
    "active": ("dayvolume", False),
}
HEATMAP_STOCKS_PER_SECTOR = 8
MOVERS_SIZE = 5
STOCK_MARKETS = {
    "in": {
        "exchanges": ("NSI",),
        "min_market_cap": 1e11,
        "summary_query": "Indian stock market today Sensex Nifty",
    },
    "us": {
        "exchanges": ("NMS", "NYQ"),
        "min_market_cap": 1e10,
        "summary_query": "US stock market today S&P 500 Dow Nasdaq",
    },
}
FAVICON_URL = "https://www.google.com/s2/favicons?domain={}&sz=64"
QUOTES_TTL_SECONDS = 60
SUMMARY_TTL_SECONDS = 15 * 60
MAX_HEADLINES = 8


def build_quote(info: dict, symbol: str, name: str, currency: str | None) -> dict:
    return {
        "symbol": symbol,
        "name": name,
        "currency": currency,
        "logo": info.get("logoUrl"),
        "price": round(info["regularMarketPrice"], 2),
        "change": round(info["regularMarketChange"], 2),
        "change_percent": round(info["regularMarketChangePercent"], 2),
    }


def build_asset(
    info: dict, closes: pd.Series, symbol: str, name: str, currency: str | None
) -> dict:
    return build_quote(info, symbol, name, currency) | {
        "points": [round(float(point), 2) for point in closes.dropna()]
    }


def build_markets(
    infos: dict[str, dict], intraday: pd.DataFrame, now: datetime
) -> dict:
    bitcoin = build_asset(
        infos[BITCOIN], intraday[BITCOIN], BITCOIN, CRYPTO[BITCOIN], "USD"
    )
    return {
        "updated_at": now.isoformat(),
        "regions": {
            region: {
                "market_open": infos[next(iter(indices))].get("marketState")
                == "REGULAR",
                "assets": [
                    build_asset(infos[symbol], intraday[symbol], symbol, name, None)
                    for symbol, name in indices.items()
                ]
                + [bitcoin],
            }
            for region, indices in REGIONS.items()
        },
        "crypto": [
            build_quote(infos[symbol], symbol, name, "USD")
            for symbol, name in CRYPTO.items()
        ],
    }


def download_markets() -> dict:
    indices = [symbol for region in REGIONS.values() for symbol in region]
    symbols = [*indices, *CRYPTO]
    with ThreadPoolExecutor(len(symbols)) as pool:
        infos = dict(
            zip(symbols, pool.map(lambda symbol: yf.Ticker(symbol).info, symbols))
        )
    intraday = yf.download(
        [*indices, BITCOIN], period="1d", interval="5m", progress=False, threads=False
    )
    return build_markets(infos, intraday["Close"], datetime.now(timezone.utc))


async def load_markets() -> dict:
    return await asyncio.to_thread(download_markets)


def stocks_query(region: Region, *filters: EquityQuery) -> EquityQuery:
    return EquityQuery(
        "and",
        [
            EquityQuery("eq", ["region", region]),
            EquityQuery("is-in", ["exchange", *STOCK_MARKETS[region]["exchanges"]]),
            *filters,
        ],
    )


def screen_stocks(
    query: EquityQuery, sort_field: str, sort_asc: bool, size: int
) -> list[dict]:
    quotes = yf.screen(query, sortField=sort_field, sortAsc=sort_asc, size=size)[
        "quotes"
    ]
    return [
        build_quote(
            quote,
            quote["symbol"],
            quote.get("longName") or quote["shortName"],
            quote.get("currency"),
        )
        | {"market_cap": quote["marketCap"]}
        for quote in quotes
        if {
            "marketCap",
            "regularMarketPrice",
            "regularMarketChange",
            "regularMarketChangePercent",
        }
        <= quote.keys()
    ]


def logo_of(symbol: str) -> str | None:
    # Yahoo has no logoUrl for stocks, so fall back to the company site's favicon; a miss only loses the icon.
    try:
        website = yf.Ticker(symbol).info.get("website")
    except Exception:
        return None
    return FAVICON_URL.format(urlparse(website).hostname) if website else None


def download_movers(region: Region) -> dict:
    large_caps = stocks_query(
        region,
        EquityQuery(
            "gt", ["intradaymarketcap", STOCK_MARKETS[region]["min_market_cap"]]
        ),
    )
    movers = {
        name: screen_stocks(large_caps, field, ascending, MOVERS_SIZE)
        for name, (field, ascending) in MOVERS.items()
    }
    stocks = [stock for group in movers.values() for stock in group]
    with ThreadPoolExecutor(MOVERS_SIZE * len(MOVERS)) as pool:
        for stock, logo in zip(
            stocks, pool.map(lambda stock: logo_of(stock["symbol"]), stocks)
        ):
            stock["logo"] = logo
    return {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "heatmap": [
            {
                "sector": sector,
                "stocks": screen_stocks(
                    stocks_query(region, EquityQuery("eq", ["sector", sector])),
                    "intradaymarketcap",
                    False,
                    HEATMAP_STOCKS_PER_SECTOR,
                ),
            }
            for sector in SECTORS
        ],
        **movers,
    }


async def load_movers(region: Region) -> dict:
    return await asyncio.to_thread(download_movers, region)


async def load_summary(region: Region) -> dict:
    results = await fetch_search_results(
        {"query": STOCK_MARKETS[region]["summary_query"], "domain_type": "news"}
    )
    return {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "headlines": [
            {
                "title": result.get("title", ""),
                "snippet": result.get("snippet", ""),
                "url": result.get("url", ""),
            }
            for result in results[:MAX_HEADLINES]
        ],
    }


async def cached(
    redis: Redis, key: str, ttl: int, load: Callable[[], Awaitable[dict]]
) -> dict:
    if hit := await redis.get(key):
        return json.loads(hit)
    data = await load()
    await redis.set(key, json.dumps(data), ex=ttl)
    return data
