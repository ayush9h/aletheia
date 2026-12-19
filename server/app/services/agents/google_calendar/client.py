from sqlalchemy.ext.asyncio import AsyncSession

from app.services.agents.google_client import GoogleClient, get_google_client


class CalendarClient(GoogleClient):
    BASE_URL = "https://www.googleapis.com/calendar/v3"
    PROVIDER = "google_calendar"
    LABEL = "Google Calendar"


async def get_calendar_client(session: AsyncSession, user_id: str) -> CalendarClient:
    return await get_google_client(CalendarClient, session, user_id)
