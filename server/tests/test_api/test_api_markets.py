from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException

from app.api.markets import get_market_movers, get_market_summary, get_markets


@pytest.mark.asyncio
@patch("app.api.markets.cached", new_callable=AsyncMock)
async def test_get_markets_returns_cached_data(mock_cached: AsyncMock) -> None:
    mock_cached.return_value = {"assets": []}

    assert await get_markets(None, AsyncMock()) == {"assets": []}
    assert mock_cached.call_args.args[1] == "markets:quotes"


@pytest.mark.asyncio
@patch(
    "app.api.markets.cached",
    new_callable=AsyncMock,
    side_effect=RuntimeError("yahoo down"),
)
async def test_get_markets_maps_failure_to_503(_: AsyncMock) -> None:
    with pytest.raises(HTTPException) as error:
        await get_markets(None, AsyncMock())

    assert error.value.status_code == 503
    assert error.value.detail == "Unable to fetch market data"


@pytest.mark.asyncio
@patch(
    "app.api.markets.cached",
    new_callable=AsyncMock,
    side_effect=RuntimeError("search down"),
)
async def test_get_market_summary_maps_failure_to_503(_: AsyncMock) -> None:
    with pytest.raises(HTTPException) as error:
        await get_market_summary(None, AsyncMock(), "in")

    assert error.value.status_code == 503


@pytest.mark.asyncio
@patch(
    "app.api.markets.cached",
    new_callable=AsyncMock,
    side_effect=RuntimeError("screener down"),
)
async def test_get_market_movers_maps_failure_to_503(_: AsyncMock) -> None:
    with pytest.raises(HTTPException) as error:
        await get_market_movers(None, AsyncMock(), "in")

    assert error.value.status_code == 503
    assert error.value.detail == "Unable to fetch market movers"


@pytest.mark.asyncio
@patch("app.api.markets.cached", new_callable=AsyncMock, return_value={"headlines": []})
async def test_get_market_summary_caches_per_region(mock_cached: AsyncMock) -> None:
    await get_market_summary(None, AsyncMock(), "us")

    assert mock_cached.call_args.args[1] == "markets:summary:us"
