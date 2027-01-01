import random
from datetime import date
from unittest.mock import AsyncMock, patch

import pytest

from app.services import ticker_search
from app.services.markets import MAX_SEARCH_RESULTS
from app.services.ticker_search import (build_index, decayed_stars,
                                        load_corpus, normalize, rebuild_index,
                                        search_index)


def symbols(index, query: str) -> list[str]:
    return [match["symbol"] for match in search_index(index, query)]


def test_trie_matches_brute_force_scan() -> None:
    rng = random.Random(7)
    listings = [
        [
            f"S{number}",
            " ".join(
                "".join(rng.choices("abc", k=rng.randint(1, 5)))
                for _ in range(rng.randint(1, 3))
            ),
            rng.random(),
        ]
        for number in range(400)
    ]
    index = build_index(listings, {})
    prefixes = {
        name[start:end]
        for _, name, _ in listings
        for start in range(len(name))
        for end in range(start + 1, len(name) + 1)
    }

    for prefix in {normalize(prefix) for prefix in prefixes} - {""}:
        expected = sorted(
            (
                (-rank, symbol)
                for symbol, name, rank in listings
                if f" {name}".find(f" {prefix}") >= 0
            )
        )[:MAX_SEARCH_RESULTS]
        assert symbols(index, prefix) == [symbol for _, symbol in expected], prefix


def test_search_matches_any_word_ticker_and_punctuation() -> None:
    index = build_index(
        [
            ["TMCV.NS", "Tata Motors Limited", 0.9],
            ["DRREDDY.NS", "Dr. Reddy's Laboratories Limited", 0.8],
            ["M&M.NS", "Mahindra & Mahindra Limited", 0.9],
        ],
        {},
    )

    assert symbols(index, "motors") == ["TMCV.NS"]
    assert symbols(index, "Dr Reddys") == ["DRREDDY.NS"]
    assert symbols(index, "m&m") == ["M&M.NS"]
    assert symbols(index, "reliance") == symbols(index, " . ") == []


def test_exact_ticker_comes_first_even_outside_top_k() -> None:
    bigger = [[f"GE{number}", "General", 0.9] for number in range(20)]
    index = build_index([*bigger, ["GE", "GE Aerospace", 0.1]], {})

    assert symbols(index, "ge")[0] == "GE"
    assert len(symbols(index, "ge")) == MAX_SEARCH_RESULTS


def test_stars_raise_rank_and_decay_over_time() -> None:
    today = date(2027, 1, 15)
    stars = decayed_stars([("OLD", date(2026, 12, 18), 16), ("NEW", today, 2)], today)
    assert stars == {"OLD": 1.0, "NEW": 2.0}

    index = build_index([["OLD", "Acme", 0.5], ["NEW", "Acme", 0.5]], stars)
    assert symbols(index, "acme") == ["NEW", "OLD"]


@pytest.mark.asyncio
@patch("app.services.ticker_search.yf.screen")
async def test_load_corpus_pages_until_total(mock_screen) -> None:
    def screen(query, offset=0, **_):
        if isinstance(query, str):
            return {"quotes": [{"symbol": "BTC-USD"}, {"symbol": "BTC-EUR"}]}
        return {
            "total": 3,
            "quotes": [{"symbol": f"S{n}"} for n in range(offset, min(offset + 2, 3))],
        }

    mock_screen.side_effect = screen
    listings = (await load_corpus())["listings"]

    assert [row[0] for row in listings] == ["S0", "S1", "S2"] * 4 + ["BTC-USD"]


@pytest.mark.asyncio
async def test_failed_rebuild_keeps_serving_previous_index(monkeypatch) -> None:
    previous = build_index([["AAPL", "Apple Inc.", 1]], {})
    monkeypatch.setattr(ticker_search, "_index", previous)

    with patch(
        "app.services.ticker_search.cached", AsyncMock(side_effect=RuntimeError)
    ):
        with pytest.raises(RuntimeError):
            await rebuild_index(AsyncMock())

    assert ticker_search.suggest("app") == [{"symbol": "AAPL", "name": "Apple Inc."}]
