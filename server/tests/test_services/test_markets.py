import json
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pandas as pd
import pytest

from app.services.markets import (BITCOIN, CRYPTO, HEATMAP_STOCKS_PER_SECTOR,
                                  MOVERS_SIZE, REGIONS, SECTORS, STOCK_MARKETS,
                                  build_markets, build_quote, cached,
                                  download_movers, download_quote,
                                  download_search, load_summary,
                                  load_watchlist, logo_of, screen_stocks)

NOW = datetime(2026, 12, 16, 10, 0, tzinfo=timezone.utc)
INDICES = [symbol for indices in REGIONS.values() for symbol in indices]


def make_inputs() -> tuple[dict[str, dict], pd.DataFrame]:
    info = {
        "regularMarketPrice": 90.004,
        "regularMarketChange": -10.0,
        "regularMarketChangePercent": -10.004,
    }
    infos = {symbol: dict(info) for symbol in [*INDICES, *CRYPTO]}
    infos["^NSEI"]["marketState"] = "PREPRE"
    infos["^GSPC"]["marketState"] = "REGULAR"
    infos[BITCOIN][
        "logoUrl"
    ] = "https://s2.coinmarketcap.com/static/img/coins/64x64/1.png"
    intraday = pd.DataFrame(
        {symbol: [95.0, None, 90.0] for symbol in [*INDICES, BITCOIN]}
    )
    return infos, intraday


def test_build_quote_rounds_yahoo_fields() -> None:
    info = {
        "regularMarketPrice": 25666.699,
        "regularMarketChange": -233.90039,
        "regularMarketChangePercent": -0.9030694,
    }

    assert build_quote(info, "^NSEI", "NIFTY 50", None) == {
        "symbol": "^NSEI",
        "name": "NIFTY 50",
        "currency": None,
        "logo": None,
        "price": 25666.7,
        "change": -233.9,
        "change_percent": -0.9,
    }


def test_build_markets_groups_indices_by_region_with_bitcoin() -> None:
    result = build_markets(*make_inputs(), NOW)

    for region, indices in REGIONS.items():
        assets = result["regions"][region]["assets"]
        assert [asset["symbol"] for asset in assets] == [*indices, BITCOIN]
        assert assets[0]["points"] == [95.0, 90.0]
    assert [quote["symbol"] for quote in result["crypto"]] == list(CRYPTO)
    assert result["crypto"][0]["logo"].endswith("/1.png")
    json.dumps(result)


def test_build_markets_reads_market_state_per_region() -> None:
    regions = build_markets(*make_inputs(), NOW)["regions"]

    assert regions["in"]["market_open"] is False
    assert regions["us"]["market_open"] is True


@pytest.mark.asyncio
@patch("app.services.markets.fetch_search_results", new_callable=AsyncMock)
async def test_load_summary_keeps_title_snippet_and_url(mock_search: AsyncMock) -> None:
    mock_search.return_value = [
        {
            "title": "Nifty falls",
            "snippet": "IT drags",
            "url": "https://a.com",
            "score": 1,
        }
    ]

    result = await load_summary("us")

    assert result["headlines"] == [
        {"title": "Nifty falls", "snippet": "IT drags", "url": "https://a.com"}
    ]
    assert mock_search.call_args.args[0] == {
        "query": STOCK_MARKETS["us"]["summary_query"],
        "domain_type": "news",
    }


@pytest.mark.asyncio
async def test_cached_returns_hit_without_loading() -> None:
    redis = AsyncMock()
    redis.get.return_value = json.dumps({"cached": True})
    load = AsyncMock()

    assert await cached(redis, "key", 60, load) == {"cached": True}
    load.assert_not_awaited()


@pytest.mark.asyncio
async def test_cached_loads_and_stores_on_miss() -> None:
    redis = AsyncMock()
    redis.get.return_value = None
    load = AsyncMock(return_value={"fresh": True})

    assert await cached(redis, "key", 60, load) == {"fresh": True}
    redis.set.assert_awaited_once_with("key", json.dumps({"fresh": True}), ex=60)


SCREEN_QUOTE = {
    "symbol": "LT.NS",
    "shortName": "LARSEN & TOUBRO",
    "longName": "Larsen & Toubro Limited",
    "currency": "INR",
    "marketCap": 5e12,
    "regularMarketPrice": 3900.5,
    "regularMarketChange": 26.3,
    "regularMarketChangePercent": 0.6789,
}


@patch("app.services.markets.yf.screen")
def test_screen_stocks_skips_incomplete_quotes(mock_screen) -> None:
    mock_screen.return_value = {
        "quotes": [SCREEN_QUOTE, {"symbol": "NEW.NS", "shortName": "NEW"}]
    }

    assert screen_stocks(MagicMock(), "percentchange", False, 5) == [
        {
            "symbol": "LT.NS",
            "name": "Larsen & Toubro Limited",
            "currency": "INR",
            "price": 3900.5,
            "change": 26.3,
            "change_percent": 0.68,
            "logo": None,
            "market_cap": 5e12,
        }
    ]
    assert mock_screen.call_args.kwargs == {
        "sortField": "percentchange",
        "sortAsc": False,
        "size": 5,
    }


@patch("app.services.markets.yf.Ticker")
@patch("app.services.markets.yf.screen", return_value={"quotes": [SCREEN_QUOTE]})
def test_download_movers_screens_each_sector_and_list(mock_screen, mock_ticker) -> None:
    mock_ticker.return_value.info = {"website": "https://www.reliance.com"}

    result = download_movers("in")

    assert [entry["sector"] for entry in result["heatmap"]] == list(SECTORS)
    assert {"gainers", "losers", "active"} <= result.keys()
    sizes = [call.kwargs["size"] for call in mock_screen.call_args_list]
    assert sizes == [MOVERS_SIZE] * 3 + [HEATMAP_STOCKS_PER_SECTOR] * len(SECTORS)
    assert [call.kwargs["sortAsc"] for call in mock_screen.call_args_list[:3]] == [
        False,
        True,
        False,
    ]
    assert (
        result["gainers"][0]["logo"]
        == "https://www.google.com/s2/favicons?domain=www.reliance.com&sz=64"
    )
    json.dumps(result)


@patch("app.services.markets.yf.Ticker")
def test_logo_of_uses_website_favicon_or_none(mock_ticker) -> None:
    mock_ticker.return_value.info = {"website": "https://www.reliance.com/about"}
    assert (
        logo_of("RELIANCE.NS")
        == "https://www.google.com/s2/favicons?domain=www.reliance.com&sz=64"
    )

    mock_ticker.return_value.info = {}
    assert logo_of("RELIANCE.NS") is None


@patch("app.services.markets.yf.Ticker")
def test_download_quote_raises_key_error_for_unknown_symbol(mock_ticker) -> None:
    mock_ticker.return_value.info = {"trailingPegRatio": None}
    with pytest.raises(KeyError):
        download_quote("NOPE")

    mock_ticker.return_value.info = SCREEN_QUOTE | {"website": "https://www.lt.com"}
    quote = download_quote("LT.NS")
    assert quote["name"] == "Larsen & Toubro Limited"
    assert "domain=www.lt.com" in quote["logo"]


@patch("app.services.markets.yf.Search")
def test_download_search_keeps_supported_markets(mock_search) -> None:
    mock_search.return_value.quotes = [
        {
            "symbol": "INFY.NS",
            "longname": "Infosys",
            "quoteType": "EQUITY",
            "exchange": "NSI",
        },
        {
            "symbol": "IOY.SG",
            "longname": "Infosys",
            "quoteType": "EQUITY",
            "exchange": "STU",
        },
        {
            "symbol": "BTC-USD",
            "shortname": "Bitcoin USD",
            "quoteType": "CRYPTOCURRENCY",
            "exchange": "CCC",
        },
        {"symbol": "BTC-EUR", "quoteType": "CRYPTOCURRENCY", "exchange": "CCC"},
        {"symbol": "ETH=F", "quoteType": "FUTURE", "exchange": "CME"},
    ]

    assert download_search("x") == {
        "results": [
            {"symbol": "INFY.NS", "name": "Infosys"},
            {"symbol": "BTC-USD", "name": "Bitcoin USD"},
        ]
    }


@pytest.mark.asyncio
async def test_load_watchlist_skips_failed_quotes_and_raises_when_all_fail() -> None:
    async def quote(_, symbol: str) -> dict:
        if symbol == "GONE":
            raise KeyError("regularMarketPrice")
        return {"symbol": symbol}

    with patch("app.services.markets.load_quote", side_effect=quote):
        result = await load_watchlist(AsyncMock(), ["TSLA", "GONE", "AAPL"], "us")
    assert [q["symbol"] for q in result["quotes"]] == ["TSLA", "AAPL"]
    assert [q["symbol"] for q in result["suggestions"]] == list(
        STOCK_MARKETS["us"]["suggestions"]
    )

    with patch("app.services.markets.load_quote", side_effect=RuntimeError("down")):
        with pytest.raises(RuntimeError):
            await load_watchlist(AsyncMock(), ["TSLA"], "us")
