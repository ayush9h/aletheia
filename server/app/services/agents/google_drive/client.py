from sqlalchemy.ext.asyncio import AsyncSession

from app.services.agents.google_client import GoogleClient, get_google_client


class DriveClient(GoogleClient):
    BASE_URL = "https://www.googleapis.com/drive/v3"
    PROVIDER = "google_drive"
    LABEL = "Google Drive"


async def get_drive_client(session: AsyncSession, user_id: str) -> DriveClient:
    return await get_google_client(DriveClient, session, user_id)
