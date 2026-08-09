"""Authentication endpoints: register, login, refresh, password reset."""
import hashlib
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db, utcnow
from app.core.security import (
    REFRESH_COOKIE_NAME,
    clear_refresh_cookie_header,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    refresh_cookie_header,
    verify_password,
)
from app.models.user import PasswordResetToken, User
from app.schemas.auth import (
    ChangePasswordIn,
    ForgotPasswordIn,
    LoginIn,
    RefreshIn,
    RegisterIn,
    ResetPasswordIn,
    TokenOut,
)
from app.schemas.common import Message
from app.schemas.user import UserOut

router = APIRouter(prefix="/auth", tags=["auth"])
limiter = Limiter(key_func=get_remote_address)

Db = Annotated[Session, Depends(get_db)]


def _token_response(user: User, response: Response) -> TokenOut:
    access = create_access_token(str(user.id))
    refresh = create_refresh_token(str(user.id))
    # Raw header (not response.set_cookie) so the CHIPS `Partitioned` attribute
    # survives — required for the refresh cookie to work cross-site from the
    # GitHub Pages storefront. See security.refresh_cookie_header.
    response.raw_headers.append((b"set-cookie", refresh_cookie_header(refresh).encode("latin-1")))
    return TokenOut(access_token=access, user=UserOut.model_validate(user))


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def register(request: Request, payload: RegisterIn, response: Response, db: Db):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _token_response(user, response)


@router.post("/login", response_model=TokenOut)
@limiter.limit("10/minute")
def login(request: Request, payload: LoginIn, response: Response, db: Db):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account has been disabled")
    return _token_response(user, response)


@router.post("/refresh", response_model=TokenOut)
def refresh(payload: RefreshIn, request: Request, response: Response, db: Db):
    token = payload.refresh_token or request.cookies.get(REFRESH_COOKIE_NAME)
    data = decode_token(token) if token else None
    if not data or data.get("type") != "refresh":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid refresh token")
    user = db.get(User, int(data["sub"]))
    if not user or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    return _token_response(user, response)


@router.post("/logout")
def logout(response: Response):
    response.raw_headers.append((b"set-cookie", clear_refresh_cookie_header().encode("latin-1")))
    return Message(message="Logged out")


@router.post("/forgot-password", response_model=Message)
@limiter.limit("5/minute")
def forgot_password(request: Request, payload: ForgotPasswordIn, db: Db):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user:
        # Always succeed to avoid user enumeration
        return Message(message="If that email exists, a reset link has been sent")
    token = secrets.token_urlsafe(32)
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hashlib.sha256(token.encode()).hexdigest(),
            expires_at=utcnow() + timedelta(hours=2),
        )
    )
    db.commit()
    link = f"/reset-password?token={token}"
    print(f"[PASSWORD RESET] {user.email} -> {link}", flush=True)
    return Message(message="If that email exists, a reset link has been sent")


@router.post("/reset-password", response_model=Message)
def reset_password(payload: ResetPasswordIn, db: Db):
    token_hash = hashlib.sha256(payload.token.encode()).hexdigest()
    record = db.query(PasswordResetToken).filter(PasswordResetToken.token_hash == token_hash).first()
    if not record or record.used or record.expires_at < utcnow():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired reset token")
    user = db.get(User, record.user_id)
    user.hashed_password = hash_password(payload.new_password)
    record.used = True
    db.commit()
    return Message(message="Password updated — you can now sign in")


@router.post("/change-password", response_model=Message)
def change_password(payload: ChangePasswordIn, user: Annotated[User, Depends(get_current_user)], db: Db):
    if not verify_password(payload.current_password, user.hashed_password):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return Message(message="Password changed")
