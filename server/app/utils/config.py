from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BASE_DIR / ".env"


class Settings(BaseSettings):

    # Groq
    GROQ_API_KEY: SecretStr
    GROQ_ORG_ID: str
    GROQ_OPENAI_RPM: int
    GROQ_META_RPM: int
    GROQ_OPENAI_TPM: int
    GROQ_META_TPM: int

    # Gemini
    GEMINI_API_KEY: SecretStr
    GEMINI_MODEL: str = "gemini-3.8-flash"
    GEMINI_RPM: int = 10
    GEMINI_RPD: int = 250

    # Google
    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: SecretStr

    # Web Search
    TINYFISH_API_KEY: str
    TINYFISH_SEARCH_RPM: int = 30
    LANGSEARCH_RPM: int = 60
    LANGSEARCH_API_KEY: SecretStr

    # MCP
    FINANCE_MCP_URL: str
    FINANCE_MCP_TOKEN: str

    # Observability and Logging
    PAPERTRAIL_ENDPOINT: str
    PAPERTRAIL_TOKEN: str
    LANGFUSE_SECRET_KEY: str
    LANGFUSE_PUBLIC_KEY: str
    LANGFUSE_BASE_URL: str

    # Storage
    DB_POSTGRES_URL: str
    PINECONE_API_KEY: str
    VOYAGE_API_KEY: str
    REDIS_URL: str

    # Miscellaneous
    CHAT_STREAM_REQUESTS_PER_MINUTE: int
    CHAT_STREAM_REQUESTS_PER_HOUR: int
    CONNECTOR_SECRET: str
    MONTHLY_TOKEN_CAP: int
    JWT_SECRET: str
    JWT_ALGORITHM: str

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        extra="ignore",
    )


settings = Settings()  # type: ignore
