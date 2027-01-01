from datetime import datetime

from sqlmodel import Field, SQLModel


# ============== User Watchlist ==================
class UserWatchlist(SQLModel, table=True):
    __tablename__ = "user_watchlist"  # type: ignore

    user_id: str = Field(primary_key=True)
    symbol: str = Field(primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
