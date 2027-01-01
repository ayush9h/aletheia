from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from sqlalchemy.exc import DatabaseError

from app.api.markets import (add_to_watchlist, get_market_movers,
                             get_market_summary, get_markets, get_watchlist,
                             remove_from_watchlist, search_markets)
from app.services.markets import MAX_WATCHLIST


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


def make_session(symbols: list[str]) -> MagicMock:
    session = MagicMock()
    result = MagicMock()
    result.scalars.return_value.all.return_value = symbols
    session.execute = AsyncMock(return_value=result)
    session.commit = AsyncMock()
    session.rollback = AsyncMock()
    session.close = AsyncMock()
    return session


@pytest.mark.asyncio
@patch("app.api.markets.cached", new_callable=AsyncMock, return_value={"results": []})
async def test_search_markets_normalizes_cache_key(mock_cached: AsyncMock) -> None:
    await search_markets(" InfoSys ", None, AsyncMock())

    assert mock_cached.call_args.args[1] == "markets:search:infosys"


@pytest.mark.asyncio
@patch("app.api.markets.load_watchlist", new_callable=AsyncMock)
async def test_get_watchlist_loads_users_symbols(mock_load: AsyncMock) -> None:
    redis = AsyncMock()

    await get_watchlist("user-1", None, redis, make_session(["INFY.NS"]), "us")

    mock_load.assert_awaited_once_with(redis, ["INFY.NS"], "us")


@pytest.mark.asyncio
@pytest.mark.parametrize("watched, added", [([], True), (["INFY.NS"], False)])
@patch("app.api.markets.load_quote", new_callable=AsyncMock)
async def test_add_to_watchlist_is_idempotent(
    mock_quote: AsyncMock, watched: list[str], added: bool
) -> None:
    session = make_session(watched)

    result = await add_to_watchlist("INFY.NS", "user-1", None, AsyncMock(), session)

    assert result == mock_quote.return_value
    assert session.add.called is added
    if added:
        row = session.add.call_args.args[0]
        assert (row.user_id, row.symbol) == ("user-1", "INFY.NS")
        session.commit.assert_awaited_once()


@pytest.mark.asyncio
@patch("app.api.markets.load_quote", new_callable=AsyncMock)
async def test_add_to_watchlist_rejects_when_full(_: AsyncMock) -> None:
    session = make_session([f"S{index}" for index in range(MAX_WATCHLIST)])

    with pytest.raises(HTTPException) as error:
        await add_to_watchlist("INFY.NS", "user-1", None, AsyncMock(), session)

    assert error.value.status_code == 409
    session.add.assert_not_called()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "failure, status", [(KeyError("price"), 404), (RuntimeError("down"), 503)]
)
async def test_add_to_watchlist_maps_quote_failures(
    failure: Exception, status: int
) -> None:
    session = make_session([])

    with patch("app.api.markets.load_quote", AsyncMock(side_effect=failure)):
        with pytest.raises(HTTPException) as error:
            await add_to_watchlist("NOPE", "user-1", None, AsyncMock(), session)

    assert error.value.status_code == status
    session.add.assert_not_called()


@pytest.mark.asyncio
async def test_remove_from_watchlist_only_touches_users_row() -> None:
    session = make_session([])

    await remove_from_watchlist("INFY.NS", "user-1", None, session)

    params = session.execute.call_args.args[0].compile().params
    assert set(params.values()) == {"user-1", "INFY.NS"}
    session.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_remove_from_watchlist_rolls_back_on_database_error() -> None:
    session = make_session([])
    session.execute.side_effect = DatabaseError("DELETE", {}, Exception("down"))

    with pytest.raises(HTTPException) as error:
        await remove_from_watchlist("INFY.NS", "user-1", None, session)

    assert error.value.status_code == 500
    session.rollback.assert_awaited_once()


@pytest.mark.asyncio
@patch("app.api.markets.cached", new_callable=AsyncMock)
@patch("app.api.markets.suggest", return_value=[{"symbol": "AAPL", "name": "Apple"}])
async def test_search_markets_prefers_local_index(
    _: MagicMock, mock_cached: AsyncMock
) -> None:
    result = await search_markets("app", None, AsyncMock())

    assert result == {"results": [{"symbol": "AAPL", "name": "Apple"}]}
    mock_cached.assert_not_called()
