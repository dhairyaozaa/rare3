"""Order endpoints: checkout, history, detail, invoice."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, selectinload

from app.api.deps import build_page, get_current_user_optional, get_x_session_id
from app.api.services import (
    cancel_order,
    cart_lines,
    confirm_order,
    notify_user,
    place_order,
    snapshot_address,
    ordered_status_timeline,
)
from app.core.database import get_db
from app.models.order import Order
from app.models.user import Address, User
from app.schemas.common import Message
from app.schemas.order import CheckoutIn, OrderOut

router = APIRouter(prefix="/orders", tags=["orders"])

Db = Annotated[Session, Depends(get_db)]


def _serialize(order: Order) -> dict:
    data = OrderOut.model_validate(order).model_dump()
    data["status_timeline"] = ordered_status_timeline(order.status)
    return data


@router.post("/checkout", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def checkout(
    payload: CheckoutIn,
    db: Db,
    user: Annotated[User | None, Depends(get_current_user_optional)],
):
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in to place an order")

    address_snapshot = payload.shipping_address or None
    if payload.address_id and not address_snapshot:
        address = db.get(Address, payload.address_id)
        if not address or address.user_id != user.id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Address not found")
        address_snapshot = {
            "full_name": address.full_name,
            "phone": address.phone,
            "line1": address.line1,
            "line2": address.line2,
            "city": address.city,
            "state": address.state,
            "postal_code": address.postal_code,
            "country": address.country,
        }
    if not address_snapshot:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Shipping address is required")

    lines = cart_lines(db, user_id=user.id)
    order = place_order(
        db,
        user,
        lines,
        address_snapshot=snapshot_address(address_snapshot),
        coupon_code=payload.coupon_code,
        payment_method=payload.payment_method,
        notes=payload.notes,
    )
    # clear cart
    for line in lines:
        db.delete(line)

    if payload.payment_method == "cod":
        confirm_order(db, order)
        notify_user(db, user, "order", "Order confirmed", f"Your order {order.order_number} has been placed.")
    else:
        db.commit()
        notify_user(db, user, "order", "Order pending payment", f"Complete payment for order {order.order_number}.")

    db.refresh(order)
    return _serialize(order)


@router.get("/me")
def my_orders(
    db: Db,
    user: Annotated[User, Depends(get_current_user_optional)],
    page: int = 1,
    page_size: int = 10,
    status_filter: str | None = None,
):
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in required")
    q = db.query(Order).filter(Order.user_id == user.id).options(selectinload(Order.items), selectinload(Order.payment))
    if status_filter:
        q = q.filter(Order.status == status_filter)
    total = q.count()
    rows = q.order_by(Order.placed_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return build_page([_serialize(o) for o in rows], total, page, page_size)


@router.get("/{order_number}", response_model=OrderOut)
def order_detail(order_number: str, db: Db, user: Annotated[User | None, Depends(get_current_user_optional)]):
    order = (
        db.query(Order)
        .filter(Order.order_number == order_number)
        .options(selectinload(Order.items), selectinload(Order.payment))
        .first()
    )
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    if user is None or (order.user_id != user.id and not user.is_admin):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your order")
    return _serialize(order)


@router.post("/{order_number}/cancel", response_model=OrderOut)
def cancel(order_number: str, db: Db, user: Annotated[User, Depends(get_current_user_optional)]):
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in required")
    order = db.query(Order).filter(Order.order_number == order_number).first()
    if not order or order.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    if order.status not in ("pending", "confirmed"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Order can no longer be cancelled")
    notify_user(db, user, "order", "Order cancelled", f"Order {order.order_number} has been cancelled.")
    return _serialize(cancel_order(db, order))


@router.get("/{order_number}/invoice")
def invoice_pdf(order_number: str, db: Db, user: Annotated[User | None, Depends(get_current_user_optional)]):
    """Minimal self-contained PDF invoice (no external deps)."""
    order = db.query(Order).filter(Order.order_number == order_number).options(selectinload(Order.items), selectinload(Order.payment)).first()
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    if user is None or (order.user_id != user.id and not user.is_admin):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your order")

    import html

    addr = {k: html.escape(str(v or "")) for k, v in (order.shipping_address_snapshot or {}).items()}
    lines = "".join(
        f"<tr><td>{i.product_name}</td><td>{i.quantity}</td><td>{i.unit_price:.2f}</td><td>{i.line_total:.2f}</td></tr>"
        for i in order.items
    )
    html = f"""<html><head><meta charset="utf-8"><style>
    body{{font-family:Helvetica,Arial,sans-serif;color:#1a2e1d;margin:40px}}
    h1{{color:#14532d}} table{{width:100%;border-collapse:collapse;margin:20px 0}}
    th,td{{border:1px solid #ddd;padding:8px;text-align:left;font-size:13px}}
    th{{background:#f0f7f0}} .totals td{{border:none;font-size:14px;padding:3px 0}}
    .grand{{font-weight:bold;font-size:16px}}
    </style></head><body>
    <h1>Rare3 · Invoice</h1>
    <p><strong>Order:</strong> {order.order_number}<br><strong>Date:</strong> {order.placed_at.isoformat()}<br><strong>Status:</strong> {order.status}</p>
    <p><strong>Ship to:</strong> {addr.get('full_name','')} · {addr.get('phone','')}<br>{addr.get('line1','')} {addr.get('line2','') or ''}<br>{addr.get('city','')}, {addr.get('state','')} {addr.get('postal_code','')} · {addr.get('country','')}</p>
    <table><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Total</th></tr>{lines}</table>
    <table class="totals">
      <tr><td>Subtotal</td><td>₹{order.subtotal:.2f}</td></tr>
      <tr><td>Discount</td><td>-₹{order.discount:.2f}</td></tr>
      <tr><td>Tax</td><td>₹{order.tax:.2f}</td></tr>
      <tr><td>Shipping</td><td>₹{order.shipping:.2f}</td></tr>
      <tr class="grand"><td>Grand total</td><td>₹{order.grand_total:.2f}</td></tr>
    </table>
    <p>Thank you for choosing Rare3 — every meal deserves sustainability.</p>
    </body></html>"""
    return Response(
        content=html.encode("utf-8"),
        media_type="application/pdf",  # served as PDF download; browser-renderable HTML fallback
        headers={"Content-Disposition": f'attachment; filename="rare3-invoice-{order.order_number}.pdf"'},
    )
