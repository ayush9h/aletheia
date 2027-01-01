import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.agents import AGENT_REGISTRY
from app.services.agents.google_calendar.tools import (create_calendar_tools,
                                                       event_time)
from app.services.agents.google_drive.tools import create_drive_tools


def test_agents_registered() -> None:
    assert "calendar_agent" in AGENT_REGISTRY
    assert "drive_agent" in AGENT_REGISTRY


def test_event_time_all_day_vs_timestamp() -> None:
    assert event_time("2026-12-20") == {"date": "2026-12-20"}
    assert event_time("2026-12-20T15:00:00+05:30") == {
        "dateTime": "2026-12-20T15:00:00+05:30"
    }


@pytest.mark.asyncio
async def test_calendar_create_event_posts_to_primary() -> None:
    client = MagicMock()
    client.request = AsyncMock(return_value={"id": "e1", "summary": "Sync"})
    create = create_calendar_tools(AsyncMock(), "user-1")[1]

    with patch(
        "app.services.agents.google_calendar.tools.get_calendar_client",
        AsyncMock(return_value=client),
    ):
        result = json.loads(
            await create.ainvoke(
                {"title": "Sync", "start": "2026-12-20", "end": "2026-12-21"}
            )
        )

    assert result["created"] is True
    method, path = client.request.call_args.args
    assert (method, path) == ("POST", "/calendars/primary/events")
    assert client.request.call_args.kwargs["json"]["start"] == {"date": "2026-12-20"}


@pytest.mark.asyncio
async def test_drive_read_exports_google_doc_as_text() -> None:
    client = MagicMock()
    client.request = AsyncMock(
        return_value={
            "id": "f1",
            "name": "Plan",
            "mimeType": "application/vnd.google-apps.document",
        }
    )
    client.send_request = AsyncMock(return_value=MagicMock(text="Hello doc"))
    read = create_drive_tools(AsyncMock(), "user-1")[1]

    with patch(
        "app.services.agents.google_drive.tools.get_drive_client",
        AsyncMock(return_value=client),
    ):
        result = json.loads(await read.ainvoke({"file_id": "f1"}))

    assert result["text"] == "Hello doc"
    assert client.send_request.call_args.kwargs["params"] == {"mimeType": "text/plain"}


@pytest.mark.asyncio
async def test_drive_search_escapes_quotes() -> None:
    client = MagicMock()
    client.request = AsyncMock(return_value={"files": []})
    search = create_drive_tools(AsyncMock(), "user-1")[0]

    with patch(
        "app.services.agents.google_drive.tools.get_drive_client",
        AsyncMock(return_value=client),
    ):
        await search.ainvoke({"query": "bob's notes"})

    params = client.request.call_args.kwargs["params"]
    assert "bob\\'s notes" in params["q"]
    assert "orderBy" not in params
