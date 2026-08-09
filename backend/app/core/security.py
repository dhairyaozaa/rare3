"""Password hashing, JWT tokens, and cookie helpers."""
from datetime import timedelta
from typing import Any

import bcrypt
import jwt

from app.core.config import settings
from app.core.database import utcnow


# ---------------------------------------------------------------- passwords
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


# ---------------------------------------------------------------------- JWT
def _create_token(subject: str, token_type: str, expires_delta: timedelta) -> str:
    now = utcnow()
    payload: dict[str, Any] = {
        "sub": subject,
        "type": token_type,
        "iat": now,
        "exp": now + expires_delta,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_access_token(subject: str) -> str:
    return _create_token(subject, "access", timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))


def create_refresh_token(subject: str) -> str:
    return _create_token(subject, "refresh", timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS))


def decode_token(token: str) -> dict[str, Any] | None:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except jwt.PyJWTError:
        return None


REFRESH_COOKIE_NAME = "rare3_refresh"


def refresh_cookie_header(token: str) -> str:
    """Build the Set-Cookie header for the httpOnly refresh token.

    Written as a raw header instead of Starlette's set_cookie() because the
    pinned Starlette version doesn't pass the `Partitioned` (CHIPS) attribute
    through. The GitHub Pages storefront (https://dhairyaozaa.github.io) calls
    the API cross-site, so the cookie needs SameSite=None; Secure (required
    for cross-site cookies) and Partitioned (keeps it usable despite Chrome's
    third-party cookie blocking). Secure also works in local dev because
    browsers treat http://localhost as a secure context.
    """
    return _refresh_cookie_header(token, settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600)


def clear_refresh_cookie_header() -> str:
    """Set-Cookie header that deletes the refresh token (logout)."""
    return _refresh_cookie_header("", 0, expires=True)


def _refresh_cookie_header(value: str, max_age: int, expires: bool = False) -> str:
    parts = [
        f"{REFRESH_COOKIE_NAME}={value}",
        "Path=/api/v1/auth",
        "HttpOnly",
        "Secure",
        "SameSite=None",
        "Partitioned",
        f"Max-Age={max_age}",
    ]
    if expires:
        # Belt-and-suspenders alongside Max-Age=0 for legacy user agents.
        parts.append("Expires=Thu, 01 Jan 1970 00:00:00 GMT")
    return "; ".join(parts)
