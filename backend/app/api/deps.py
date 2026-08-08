"""Reusable FastAPI dependencies: auth, RBAC, pagination."""
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


def _user_from_token(db: Session, token: str | None, *, required: bool) -> User | None:
    if not token:
        if required:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
        return None
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        if required:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
        return None
    user = db.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        if required:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Account disabled")
        return None
    return user


def get_current_user(
    db: Annotated[Session, Depends(get_db)],
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User:
    return _user_from_token(db, credentials.credentials if credentials else None, required=True)


def get_current_user_optional(
    db: Annotated[Session, Depends(get_db)],
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User | None:
    return _user_from_token(db, credentials.credentials if credentials else None, required=False)


def require_admin(current_user: Annotated[User, Depends(get_current_user)]) -> User:
    if not current_user.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin privileges required")
    return current_user


def get_x_session_id(x_session_id: Annotated[str | None, Header()] = None) -> str | None:
    return x_session_id


# ------------------------------------------------------------------ pagination
def page_params(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 24,
) -> tuple[int, int]:
    return page, page_size


def build_page(items: list, total: int, page: int, page_size: int):
    from app.schemas.common import Page

    return Page(items=items, total=total, page=page, page_size=page_size, pages=max((total + page_size - 1) // page_size, 0))
