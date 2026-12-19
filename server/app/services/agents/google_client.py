from datetime import datetime, timedelta
from typing import TypeVar

import httpx
import structlog
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.db_service.models import UserConnectors
from app.utils.config import settings

logger = structlog.get_logger(__name__)

TOKEN_URL = "https://oauth2.googleapis.com/token"


class GoogleClient:
    """Token refresh and requests shared by the Gmail, Calendar and Drive connectors."""

    BASE_URL = ""
    PROVIDER = ""
    LABEL = ""

    def __init__(self, connector: UserConnectors, session: AsyncSession):
        self.connector = connector
        self.session = session

    @classmethod
    def not_connected_message(cls) -> str:
        return f"{cls.LABEL} isn't connected. Connect it from Connectors in the sidebar, then ask again."

    @classmethod
    def reauth_message(cls) -> str:
        return f"{cls.LABEL} access expired. Reconnect {cls.LABEL} from Connectors in the sidebar, then ask again."

    async def user_reauth(self) -> None:
        self.connector.status = "reauth"
        await self.session.commit()

    async def access_token(self) -> str:
        expires_at = self.connector.token_expires_at
        if expires_at and expires_at > datetime.utcnow() + timedelta(minutes=1):
            return self.connector.access_token or ""

        if not self.connector.refresh_token:
            await self.user_reauth()
            raise ValueError(self.reauth_message())

        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                TOKEN_URL,
                data={
                    "grant_type": "refresh_token",
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET.get_secret_value(),
                    "refresh_token": self.connector.refresh_token,
                },
            )

        if response.status_code in (400, 401):
            logger.warning(
                f"{self.LABEL} token refresh rejected", user_id=self.connector.user_id
            )
            await self.user_reauth()
            raise ValueError(self.reauth_message())
        response.raise_for_status()

        data = response.json()
        self.connector.access_token = data["access_token"]
        self.connector.token_expires_at = datetime.utcnow() + timedelta(
            seconds=int(data.get("expires_in", 3600))
        )
        self.connector.updated_at = datetime.utcnow()
        await self.session.commit()
        return self.connector.access_token

    async def send_request(self, method: str, path: str, **kwargs) -> httpx.Response:
        token = await self.access_token()
        async with httpx.AsyncClient(base_url=self.BASE_URL, timeout=30) as client:
            response = await client.request(
                method,
                path,
                headers={"Authorization": f"Bearer {token}"},
                **kwargs,
            )

        if response.status_code == 401:
            await self.user_reauth()
            raise ValueError(self.reauth_message())
        if response.status_code >= 400:
            raise RuntimeError(
                f"{self.LABEL} API error: path={path}, status={response.status_code}"
            )
        return response

    async def request(self, method: str, path: str, **kwargs) -> dict:
        return (await self.send_request(method, path, **kwargs)).json()


T = TypeVar("T", bound="GoogleClient")


async def get_google_client(
    cls: type[T], session: AsyncSession, user_id: str
) -> T:
    statement = select(UserConnectors).where(
        UserConnectors.user_id == user_id,
        UserConnectors.provider == cls.PROVIDER,
    )
    result = await session.execute(statement)
    connector = result.scalar_one_or_none()

    if connector and connector.status == "reauth":
        raise ValueError(cls.reauth_message())

    if not connector or connector.status != "connected" or not connector.access_token:
        raise ValueError(cls.not_connected_message())

    return cls(connector, session)
