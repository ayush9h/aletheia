import json
from datetime import datetime, timezone

from langchain_core.tools import tool

from app.services.agents.google_calendar.client import get_calendar_client


def event_time(value: str) -> dict:
    return {"date": value} if len(value) == 10 else {"dateTime": value}


def create_calendar_tools(session, user_id: str):

    @tool
    async def calendar_list_events(
        time_min: str | None = None,
        time_max: str | None = None,
        query: str = "",
        limit: int = 10,
    ) -> str:
        """
        List events on the user's primary Google Calendar, soonest first.
        """

        client = await get_calendar_client(session, user_id)

        params = {
            "timeMin": time_min or datetime.now(timezone.utc).isoformat(),
            "singleEvents": "true",
            "orderBy": "startTime",
            "maxResults": min(limit, 50),
        }
        if time_max:
            params["timeMax"] = time_max
        if query:
            params["q"] = query

        listing = await client.request(
            "GET", "/calendars/primary/events", params=params
        )
        events = [
            {
                "id": e.get("id"),
                "title": e.get("summary", "(no title)"),
                "start": e.get("start"),
                "end": e.get("end"),
                "location": e.get("location"),
                "link": e.get("htmlLink"),
            }
            for e in listing.get("items", [])
        ]

        return json.dumps(
            {
                "timeZone": listing.get("timeZone"),
                "count": len(events),
                "events": events,
            },
            ensure_ascii=False,
        )

    @tool
    async def calendar_create_event(
        title: str, start: str, end: str, description: str = "", location: str = ""
    ) -> str:
        """
        Add an event to the user's primary Google Calendar.
        """

        client = await get_calendar_client(session, user_id)

        event = await client.request(
            "POST",
            "/calendars/primary/events",
            json={
                "summary": title,
                "description": description,
                "location": location,
                "start": event_time(start),
                "end": event_time(end),
            },
        )

        return json.dumps(
            {
                "created": True,
                "id": event.get("id"),
                "title": event.get("summary"),
                "start": event.get("start"),
                "end": event.get("end"),
                "link": event.get("htmlLink"),
            },
            ensure_ascii=False,
        )

    return [calendar_list_events, calendar_create_event]
