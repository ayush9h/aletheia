import base64
from email.message import EmailMessage

from sqlalchemy.ext.asyncio import AsyncSession

from app.services.agents.google_client import GoogleClient, get_google_client


class GmailClient(GoogleClient):
    BASE_URL = "https://gmail.googleapis.com/gmail/v1/users/me"
    PROVIDER = "gmail"
    LABEL = "Gmail"

    async def send(self, to: str, subject: str, body: str) -> dict:
        message = EmailMessage()
        message["To"] = to
        message["Subject"] = subject
        message.set_content(body)
        raw = base64.urlsafe_b64encode(message.as_bytes()).decode()
        return await self.request("POST", "/messages/send", json={"raw": raw})


async def get_gmail_client(session: AsyncSession, user_id: str) -> GmailClient:
    return await get_google_client(GmailClient, session, user_id)
