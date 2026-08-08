"""Customer profile and address management."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import Address, User
from app.models.marketing import Notification
from app.schemas.common import Message
from app.schemas.user import AddressIn, AddressOut, ProfileUpdate, UserOut

router = APIRouter(prefix="/users", tags=["users"])

Db = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user


@router.patch("/me", response_model=UserOut)
def update_me(payload: ProfileUpdate, user: CurrentUser, db: Db):
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(user, k, v)
    db.commit()
    db.refresh(user)
    return user


# ------------------------------------------------------------------ addresses
@router.get("/addresses", response_model=list[AddressOut])
def list_addresses(user: CurrentUser, db: Db):
    return db.query(Address).filter(Address.user_id == user.id).order_by(Address.is_default.desc()).all()


@router.post("/addresses", response_model=AddressOut, status_code=status.HTTP_201_CREATED)
def create_address(payload: AddressIn, user: CurrentUser, db: Db):
    if payload.is_default:
        for a in db.query(Address).filter(Address.user_id == user.id, Address.is_default).all():
            a.is_default = False
    address = Address(user_id=user.id, **payload.model_dump())
    db.add(address)
    db.commit()
    db.refresh(address)
    return address


@router.patch("/addresses/{address_id}", response_model=AddressOut)
def update_address(address_id: int, payload: AddressIn, user: CurrentUser, db: Db):
    address = db.get(Address, address_id)
    if not address or address.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Address not found")
    if payload.is_default:
        for a in db.query(Address).filter(Address.user_id == user.id, Address.is_default).all():
            a.is_default = False
    for k, v in payload.model_dump().items():
        setattr(address, k, v)
    db.commit()
    db.refresh(address)
    return address


@router.delete("/addresses/{address_id}", response_model=Message)
def delete_address(address_id: int, user: CurrentUser, db: Db):
    address = db.get(Address, address_id)
    if not address or address.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Address not found")
    db.delete(address)
    db.commit()
    return Message(message="Address deleted")


# --------------------------------------------------------------- notifications
@router.get("/notifications")
def list_notifications(user: CurrentUser, db: Db, limit: int = 20):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": n.id,
            "type": n.type,
            "title": n.title,
            "body": n.body,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in rows
    ]


@router.post("/notifications/read-all", response_model=Message)
def mark_all_read(user: CurrentUser, db: Db):
    for n in user.notifications:
        n.is_read = True
    db.commit()
    return Message(message="All notifications marked as read")
