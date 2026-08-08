"""Cart endpoints — works for guests (session_id) and authenticated users."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_optional, get_x_session_id
from app.api.services import cart_lines, cart_summary
from app.core.database import get_db
from app.models.catalog import Product
from app.models.marketing import CartItem
from app.models.user import User
from app.schemas.cart import CartItemIn, CartLine, CartOut, CartUpdateIn, MergeCartIn
from app.schemas.common import Message, ProductSummary

router = APIRouter(prefix="/cart", tags=["cart"])

Db = Annotated[Session, Depends(get_db)]
OptionalUser = Annotated[User | None, Depends(get_current_user_optional)]


def _cart_response(db: Db, user: User | None, session_id: str | None) -> CartOut:
    lines = cart_lines(db, user_id=user.id if user else None, session_id=session_id)
    summary = cart_summary(lines)
    lines_out = []
    for line in lines:
        p = line.product
        lines_out.append(
            CartLine(
                product=ProductSummary(
                    id=p.id,
                    name=p.name,
                    slug=p.slug,
                    price=float(p.price),
                    discount_percent=float(p.discount_percent),
                    final_price=p.final_price,
                    image=p.primary_image,
                    stock=p.stock,
                ),
                quantity=line.quantity,
                saved_for_later=line.saved_for_later,
            )
        )
    # totals computed excluding saved-for-later
    active = [l for l in lines if not l.saved_for_later]
    summary = cart_summary(active)
    return CartOut(session_id=session_id or None, lines=lines_out, **summary)


def _find_line(db: Db, user: User | None, session_id: str | None, product_id: int) -> CartItem | None:
    q = db.query(CartItem).filter(CartItem.product_id == product_id)
    if user is not None:
        q = q.filter(CartItem.user_id == user.id)
    else:
        q = q.filter(CartItem.session_id == session_id, CartItem.user_id.is_(None))
    return q.first()


@router.get("", response_model=CartOut)
def get_cart(db: Db, user: OptionalUser, session_id: Annotated[str | None, Depends(get_x_session_id)]):
    return _cart_response(db, user, session_id)


@router.post("/items", response_model=CartOut, status_code=status.HTTP_201_CREATED)
def add_item(payload: CartItemIn, db: Db, user: OptionalUser, session_id: Annotated[str | None, Depends(get_x_session_id)]):
    product = db.get(Product, payload.product_id)
    if not product or not product.is_active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    if product.stock <= 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"{product.name} is out of stock")
    line = _find_line(db, user, session_id, payload.product_id)
    if line:
        line.quantity = min(line.quantity + payload.quantity, product.stock)
        line.saved_for_later = payload.saved_for_later
    else:
        line = CartItem(
            user_id=user.id if user else None,
            session_id=None if user else (session_id or "guest"),
            product_id=product.id,
            quantity=min(payload.quantity, product.stock),
            saved_for_later=payload.saved_for_later,
        )
        db.add(line)
    db.commit()
    return _cart_response(db, user, session_id)


@router.patch("/items/{product_id}", response_model=CartOut)
def update_item(product_id: int, payload: CartUpdateIn, db: Db, user: OptionalUser, session_id: Annotated[str | None, Depends(get_x_session_id)]):
    line = _find_line(db, user, session_id, product_id)
    if not line:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Item not in cart")
    if payload.quantity is not None:
        if payload.quantity <= 0:
            db.delete(line)
        else:
            line.quantity = min(payload.quantity, line.product.stock)
    if payload.saved_for_later is not None:
        line.saved_for_later = payload.saved_for_later
    db.commit()
    return _cart_response(db, user, session_id)


@router.delete("/items/{product_id}", response_model=CartOut)
def remove_item(product_id: int, db: Db, user: OptionalUser, session_id: Annotated[str | None, Depends(get_x_session_id)]):
    line = _find_line(db, user, session_id, product_id)
    if line:
        db.delete(line)
        db.commit()
    return _cart_response(db, user, session_id)


@router.post("/merge", response_model=CartOut)
def merge_cart(payload: MergeCartIn, db: Db, user: OptionalUser):
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in required to merge carts")
    guest_lines = (
        db.query(CartItem).filter(CartItem.session_id == payload.session_id, CartItem.user_id.is_(None)).all()
        if payload.session_id
        else []
    )
    for g in guest_lines:
        existing = _find_line(db, user, None, g.product_id)
        if existing:
            existing.quantity = min(existing.quantity + g.quantity, g.product.stock)
        else:
            db.add(CartItem(user_id=user.id, product_id=g.product_id, quantity=g.quantity, saved_for_later=g.saved_for_later))
        db.delete(g)
    db.commit()
    return _cart_response(db, user, None)


@router.delete("", response_model=Message)
def clear_cart(db: Db, user: OptionalUser, session_id: Annotated[str | None, Depends(get_x_session_id)]):
    for line in cart_lines(db, user_id=user.id if user else None, session_id=session_id):
        db.delete(line)
    db.commit()
    return Message(message="Cart cleared")
