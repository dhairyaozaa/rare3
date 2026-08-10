"""Application settings, loaded from environment variables."""
from functools import lru_cache
from typing import Annotated, List

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # App
    APP_NAME: str = "Rare3"
    ENVIRONMENT: str = "development"
    API_V1_PREFIX: str = "/api/v1"
    SECRET_KEY: str = "dev-secret-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14

    # Database
    DATABASE_URL: str = "sqlite:///./rare3.db"

    # CORS
    # NoDecode: accept a comma-separated string from .env (e.g. "a.com,b.com")
    # instead of requiring pydantic-settings to JSON-decode the list.
    # NOTE: entries are matched literally by the CORS middleware, so tunnel
    # origins (Cloudflare / ngrok) must be matched via CORS_ORIGIN_REGEX below.
    CORS_ORIGINS: Annotated[List[str], NoDecode] = [
        # Live storefront deployed to GitHub Pages
        "https://dhairyaozaa.github.io",
        # Local development (Vite dev server, proxied to the local API)
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ]

    # Tunnels exposing the laptop backend (any subdomain of these public hosts):
    #   - Cloudflare quick tunnels (used by start.bat) -> https://<id>.trycloudflare.com
    #   - ngrok free tunnels -> https://<id>.ngrok-free.app / ngrok.io
    CORS_ORIGIN_REGEX: str = r"https://[a-z0-9-]+\.trycloudflare\.com|https://.*\.(ngrok-free\.(app|dev)|ngrok\.io)"

    # Storage
    UPLOAD_DIR: str = "../uploads"
    S3_BUCKET: str | None = None
    S3_REGION: str | None = None
    S3_ACCESS_KEY: str | None = None
    S3_SECRET_KEY: str | None = None

    # Payments (optional)
    STRIPE_SECRET_KEY: str | None = None
    STRIPE_WEBHOOK_SECRET: str | None = None
    RAZORPAY_KEY_ID: str | None = None
    RAZORPAY_KEY_SECRET: str | None = None

    # SMTP (optional)
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    MAIL_FROM: str = "Rare3 <no-reply@rare3.com>"

    # Rate limiting
    RATE_LIMIT_AUTH: str = "10/minute"

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _split_origins(cls, v):
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v

    @property
    def is_sqlite(self) -> bool:
        return self.DATABASE_URL.startswith("sqlite")

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
