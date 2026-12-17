import json
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pandas as pd
import pytest

from app.services.markets import (CRYPTO, HEATMAP_STOCKS_PER_SECTOR,
                                  MOVERS_SIZE, SECTORS, TOP_ASSETS, WATCHLIST,
                                  build_markets, build_quote, cached,
                                  download_movers, load_summary, screen_stocks)

NOW = datetime(2026, 12, 16, 10, 0, tzinfo=timezone.utc)


def make_inputs(market_state: str) -> tuple[dict[str, dict], pd.DataFrame]:
    info = {"regularMarketPrice": 90.004, "regularMarketChange": -10.0, "regularMarketChangePercent": -10.004}
    infos = {symbol: dict(info) for symbol in [*TOP_ASSETS, *WATCHLIST, *CRYPTO]}
    infos["^NSEI"]["marketState"] = market_state
    intraday = pd.DataFrame({symbol: [95.0, None, 90.0] for symbol in TOP_ASSETS})
    return infos, intraday


def test_build_quote_rounds_yahoo_fields() -> None:
    info = {"regularMarketPrice": 25666.699, "regularMarketChange": -233.90039, "regularMarketChangePercent": -0.9030694}

    assert build_quote(info, "^NSEI", "NIFTY 50", None) == {
        "symbol": "^NSEI",
        "name": "NIFTY 50",
        "currency": None,
        "price": 25666.7,
        "change": -233.9,
        "change_percent": -0.9,
    }


def test_build_markets_shapes_assets_and_watchlist() -> None:
    result = build_markets(*make_inputs("REGULAR"), NOW)

    assert result["market_open"] is True
    assert [asset["symbol"] for asset in result["assets"]] == list(TOP_ASSETS)
    assert result["assets"][0]["points"] == [95.0, 90.0]
    assert [quote["currency"] for quote in result["watchlist"]] == ["INR"] * len(WATCHLIST)
    assert [quote["symbol"] for quote in result["crypto"]] == list(CRYPTO)
    json.dumps(result)


def test_build_markets_marks_closed_outside_regular_session() -> None:
    assert build_markets(*make_inputs("PREPRE"), NOW)["market_open"] is False


@pytest.mark.asyncio
@patch("app.services.markets.fetch_search_results", new_callable=AsyncMock)
async def test_load_summary_keeps_title_snippet_and_url(mock_search: AsyncMock) -> None:
    mock_search.return_value = [{"title": "Nifty falls", "snippet": "IT drags", "url": "https://a.com", "score": 1}]

    result = await load_summary()

    assert result["headlines"] == [{"title": "Nifty falls", "snippet": "IT drags", "url": "https://a.com"}]
    assert mock_search.call_args.args[0]["domain_type"] == "news"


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
    "marketCap": 5e12,
    "regularMarketPrice": 3900.5,
    "regularMarketChange": 26.3,
    "regularMarketChangePercent": 0.6789,
}


@patch("app.services.markets.yf.screen")
def test_screen_stocks_skips_incomplete_quotes(mock_screen) -> None:
    mock_screen.return_value = {"quotes": [SCREEN_QUOTE, {"symbol": "NEW.NS", "shortName": "NEW"}]}

    assert screen_stocks(MagicMock(), "percentchange", False, 5) == [
        {
            "symbol": "LT.NS",
            "name": "Larsen & Toubro Limited",
            "currency": "INR",
            "price": 3900.5,
            "change": 26.3,
            "change_percent": 0.68,
            "market_cap": 5e12,
        }
    ]
    assert mock_screen.call_args.kwargs == {"sortField": "percentchange", "sortAsc": False, "size": 5}


@patch("app.services.markets.yf.screen", return_value={"quotes": [SCREEN_QUOTE]})
def test_download_movers_screens_each_sector_and_list(mock_screen) -> None:
    result = download_movers()

    assert [entry["sector"] for entry in result["heatmap"]] == list(SECTORS)
    assert {"gainers", "losers", "active"} <= result.keys()
    sizes = [call.kwargs["size"] for call in mock_screen.call_args_list]
    assert sizes == [HEATMAP_STOCKS_PER_SECTOR] * len(SECTORS) + [MOVERS_SIZE] * 3
    assert [call.kwargs["sortAsc"] for call in mock_screen.call_args_list[-3:]] == [False, True, False]
    json.dumps(result)
