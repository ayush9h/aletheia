import asyncio
import json
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone

import pandas as pd
import yfinance as yf
from redis.asyncio import Redis
from yfinance import EquityQuery

from app.services.agents.web_search.tools.tinyfish import fetch_search_results

TOP_ASSETS = {
    "^NSEI": ("NIFTY 50", None),
    "^BSESN": ("S&P BSE Sensex", None),
    "^NSEBANK": ("Nifty Bank", None),
    "BTC-USD": ("Bitcoin", "USD"),
}
WATCHLIST = {
    "TATATECH.NS": "Tata Technologies",
    "RELIANCE.NS": "Reliance Industries",
    "ICICIGI.NS": "ICICI Lombard",
    "HDFCBANK.NS": "HDFC Bank",
}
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
MOVERS_MIN_MARKET_CAP = 1e11
MARKET_INDEX = "^NSEI"
QUOTES_TTL_SECONDS = 60
SUMMARY_TTL_SECONDS = 15 * 60
SUMMARY_QUERY = "Indian stock market today Sensex Nifty"
MAX_HEADLINES = 8


def build_quote(info: dict, symbol: str, name: str, currency: str | None) -> dict:
    return {
        "symbol": symbol,
        "name": name,
        "currency": currency,
        "price": round(info["regularMarketPrice"], 2),
        "change": round(info["regularMarketChange"], 2),
        "change_percent": round(info["regularMarketChangePercent"], 2),
    }


def build_markets(infos: dict[str, dict], intraday: pd.DataFrame, now: datetime) -> dict:
    return {
        "market_open": infos[MARKET_INDEX].get("marketState") == "REGULAR",
        "updated_at": now.isoformat(),
        "assets": [
            build_quote(infos[symbol], symbol, name, currency)
            | {"points": [round(float(p), 2) for p in intraday[symbol].dropna()]}
            for symbol, (name, currency) in TOP_ASSETS.items()
        ],
        "watchlist": [
            build_quote(infos[symbol], symbol, name, "INR")
            for symbol, name in WATCHLIST.items()
        ],
        "crypto": [
            build_quote(infos[symbol], symbol, name, "USD")
            for symbol, name in CRYPTO.items()
        ],
    }


def download_markets() -> dict:
    symbols = dict.fromkeys([*TOP_ASSETS, *WATCHLIST, *CRYPTO])
    infos = {symbol: yf.Ticker(symbol).info for symbol in symbols}
    intraday = yf.download(list(TOP_ASSETS), period="1d", interval="5m", progress=False, threads=False)
    return build_markets(infos, intraday["Close"], datetime.now(timezone.utc))


async def load_markets() -> dict:
    return await asyncio.to_thread(download_markets)


def nse_query(*filters: EquityQuery) -> EquityQuery:
    return EquityQuery(
        "and",
        [EquityQuery("eq", ["region", "in"]), EquityQuery("is-in", ["exchange", "NSI"]), *filters],
    )


def screen_stocks(query: EquityQuery, sort_field: str, sort_asc: bool, size: int) -> list[dict]:
    quotes = yf.screen(query, sortField=sort_field, sortAsc=sort_asc, size=size)["quotes"]
    return [
        build_quote(quote, quote["symbol"], quote.get("longName") or quote["shortName"], "INR")
        | {"market_cap": quote["marketCap"]}
        for quote in quotes
        if {"marketCap", "regularMarketPrice", "regularMarketChange", "regularMarketChangePercent"} <= quote.keys()
    ]


def download_movers() -> dict:
    large_caps = nse_query(EquityQuery("gt", ["intradaymarketcap", MOVERS_MIN_MARKET_CAP]))
    return {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "heatmap": [
            {
                "sector": sector,
                "stocks": screen_stocks(
                    nse_query(EquityQuery("eq", ["sector", sector])),
                    "intradaymarketcap",
                    False,
                    HEATMAP_STOCKS_PER_SECTOR,
                ),
            }
            for sector in SECTORS
        ],
        **{
            name: screen_stocks(large_caps, field, ascending, MOVERS_SIZE)
            for name, (field, ascending) in MOVERS.items()
        },
    }


async def load_movers() -> dict:
    return await asyncio.to_thread(download_movers)


async def load_summary() -> dict:
    results = await fetch_search_results({"query": SUMMARY_QUERY, "domain_type": "news"})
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


async def cached(redis: Redis, key: str, ttl: int, load: Callable[[], Awaitable[dict]]) -> dict:
    if hit := await redis.get(key):
        return json.loads(hit)
    data = await load()
    await redis.set(key, json.dumps(data), ex=ttl)
    return data
