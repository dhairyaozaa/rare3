"""Wishlist endpoints (authenticated)."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.catalog import Product
from app.models.marketing import WishlistItem
from app.models.user import User
from app.schemas.catalog import ProductOut
from app.schemas.common import Message

router = APIRouter(prefix="/wishlist", tags=["wishlist"])

Db = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


@router.get("", response_model=list[ProductOut])
def get_wishlist(user: CurrentUser, db: Db):
    rows = db.query(WishlistItem).filter(WishlistItem.user_id == user.id).order_by(WishlistItem.created_at.desc()).all()
    return [ProductOut.model_validate(w.product) for w in rows]


@router.post("/{product_id}", response_model=Message, status_code=status.HTTP_201_CREATED)
def add_to_wishlist(product_id: int, user: CurrentUser, db: Db):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    existing = db.query(WishlistItem).filter(WishlistItem.user_id == user.id, WishlistItem.product_id == product_id).first()
    if not existing:
        db.add(WishlistItem(user_id=user.id, product_id=product_id))
        db.commit()
    return Message(message="Added to wishlist")


@router.delete("/{product_id}", response_model=Message)
def remove_from_wishlist(product_id: int, user: CurrentUser, db: Db):
    db.query(WishlistItem).filter(WishlistItem.user_id == user.id, WishlistItem.product_id == product_id).delete()
    db.commit()
    return Message(message="Removed from wishlist")


@router.get("/ids", response_model=list[int])
def wishlist_ids(user: CurrentUser, db: Db):
    rows = db.query(WishlistItem.product_id).filter(WishlistItem.user_id == user.id).all()
    return [r[0] for r in rows]
