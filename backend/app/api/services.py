"""Shared business logic: cart math, coupons, orders, inventory, notifications."""
import re
import secrets
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import utcnow
from app.models.marketing import CartItem, Coupon, Notification
from app.models.order import Order, OrderItem, Payment
from app.models.inventory import InventoryHistory
from app.models.user import User

TAX_RATE = 0.05  # 5% GST
FREE_SHIPPING_ABOVE = 1999.0
SHIPPING_FEE = 99.0

_SLUG_RE = re.compile(r"[^a-z0-9]+")


def slugify(text: str) -> str:
    slug = _SLUG_RE.sub("-", text.lower()).strip("-")
    return slug or secrets.token_hex(4)


def gen_order_number() -> str:
    return "R3-" + utcnow().strftime("%Y%m%d%H%M%S") + secrets.token_hex(2).upper()


# ------------------------------------------------------------------ cart math
def cart_lines(db: Session, *, user_id: int | None = None, session_id: str | None = None) -> list[CartItem]:
    q = db.query(CartItem)
    if user_id is not None:
        q = q.filter(CartItem.user_id == user_id)
    elif session_id:
        q = q.filter(CartItem.session_id == session_id, CartItem.user_id.is_(None))
    else:
        return []
    return q.order_by(CartItem.created_at).all()


def cart_summary(lines: list[CartItem]) -> dict:
    subtotal = 0.0
    count = 0
    for line in lines:
        subtotal += line.product.final_price * line.quantity
        count += line.quantity
    shipping = 0.0 if subtotal >= FREE_SHIPPING_ABOVE else (SHIPPING_FEE if subtotal > 0 else 0.0)
    tax = round(subtotal * TAX_RATE, 2)
    return {
        "subtotal": round(subtotal, 2),
        "shipping": shipping,
        "tax": tax,
        "discount": 0.0,
        "grand_total": round(subtotal + tax + shipping, 2),
        "item_count": count,
    }


# -------------------------------------------------------------------- coupons
def compute_coupon_discount(coupon: Coupon, subtotal: float) -> float:
    if subtotal < float(coupon.min_order_amount or 0):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Minimum order of ₹{coupon.min_order_amount} required for this coupon")
    discount = subtotal * float(coupon.value) / 100 if coupon.type == "percent" else float(coupon.value)
    if coupon.max_discount is not None:
        discount = min(discount, float(coupon.max_discount))
    return round(min(discount, subtotal), 2)


def get_valid_coupon(db: Session, code: str, subtotal: float) -> Coupon:
    coupon = db.query(Coupon).filter(Coupon.code.ilike(code.strip())).first()
    if not coupon or not coupon.is_active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invalid coupon code")
    if not coupon.is_valid_window:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Coupon has expired")
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Coupon usage limit reached")
    return coupon


# -------------------------------------------------------------------- orders
def snapshot_address(d: dict | None) -> dict | None:
    if not d:
        return None
    keys = ["full_name", "phone", "line1", "line2", "city", "state", "postal_code", "country"]
    return {k: d.get(k) for k in keys if d.get(k) is not None}


def build_order_items(db: Session, order: Order, lines: list[CartItem]) -> None:
    for line in lines:
        p = line.product
        item = OrderItem(
            order=order,
            product_id=p.id,
            product_name=p.name,
            product_sku=p.sku,
            product_image=p.primary_image,
            unit_price=p.final_price,
            quantity=line.quantity,
            line_total=round(p.final_price * line.quantity, 2),
        )
        db.add(item)


def place_order(db: Session, user: User, lines: list[CartItem], *, address_snapshot, coupon_code, payment_method, notes) -> Order:
    if not lines:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Cart is empty")
    for line in lines:
        p = line.product
        if not p.is_active:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"{p.name} is no longer available")
        if p.stock < line.quantity:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Only {p.stock} left of {p.name}")

    summary = cart_summary(lines)
    coupon = get_valid_coupon(db, coupon_code, summary["subtotal"]) if coupon_code else None
    discount = compute_coupon_discount(coupon, summary["subtotal"]) if coupon else 0.0
    subtotal = summary["subtotal"]
    grand_total = round(subtotal - discount + summary["tax"] + summary["shipping"], 2)
    if coupon:
        coupon.used_count += 1

    order = Order(
        order_number=gen_order_number(),
        user_id=user.id,
        coupon_id=coupon.id if coupon else None,
        status="pending",
        subtotal=subtotal,
        discount=discount,
        tax=summary["tax"],
        shipping=summary["shipping"],
        grand_total=grand_total,
        notes=notes,
        shipping_address_snapshot=address_snapshot,
    )
    db.add(order)
    db.flush()  # assign order.id
    build_order_items(db, order, lines)
    db.add(Payment(order_id=order.id, method=payment_method, status="pending", amount=grand_total))
    db.flush()

    # Reserve stock
    for line in lines:
        inv = line.product.inventory
        if inv is not None:
            inv.reserved += line.quantity
    return order


def confirm_order(db: Session, order: Order) -> None:
    """Mark order confirmed and deduct stock (from reserved)."""
    if order.status != "pending":
        return
    order.status = "confirmed"
    # Deduct via inventory of each product
    for item in order.items:
        product = item.product
        if product.inventory is not None:
            product.inventory.reserved = max(product.inventory.reserved - item.quantity, 0)
            product.inventory.quantity -= item.quantity
            db.add(
                InventoryHistory(
                    product_id=item.product_id,
                    order_id=order.id,
                    delta=-item.quantity,
                    reason="order",
                )
            )
            product.stock = product.inventory.quantity
    if order.payment:
        order.payment.status = "paid" if order.payment.method != "cod" else "pending"
    db.commit()


def cancel_order(db: Session, order: Order) -> Order:
    if order.status in ("delivered", "refunded", "cancelled"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Order is already {order.status}")
    for item in order.items:
        product = item.product
        if product.inventory is not None:
            if order.status == "pending":
                product.inventory.reserved = max(product.inventory.reserved - item.quantity, 0)
            else:
                product.inventory.quantity += item.quantity
                db.add(
                    InventoryHistory(
                        product_id=item.product_id,
                        order_id=order.id,
                        delta=item.quantity,
                        reason="refund",
                        note="Order cancelled",
                    )
                )
            product.stock = product.inventory.quantity
    order.status = "cancelled"
    if order.payment:
        order.payment.status = "refunded" if order.payment.status == "paid" else order.payment.status
    db.commit()
    db.refresh(order)
    return order


# -------------------------------------------------------------- notifications
def notify_user(db: Session, user: User, type_: str, title: str, body: str | None = None) -> None:
    db.add(Notification(user_id=user.id, type=type_, title=title, body=body))


def notify_admins(db: Session, type_: str, title: str, body: str | None = None) -> None:
    for admin in db.query(User).filter(User.role == "admin").all():
        notify_user(db, admin, type_, title, body)


def send_email(to: str, subject: str, body: str) -> None:
    """Console-backed mailer; plug SMTP via env when required."""
    print(f"[MAIL] to={to} subject={subject}\n{body}", flush=True)


# ------------------------------------------------------------------- generic
def ordered_status_timeline(current: str) -> list[str]:
    from app.models.order import ORDER_STATUSES

    idx = ORDER_STATUSES.index(current) if current in ORDER_STATUSES else -1
    return ORDER_STATUSES[: idx + 1] if idx >= 0 else [current]


def apply_order_status(db: Session, order: Order, new_status: str, tracking: str | None = None) -> Order:
    allowed = {
        "pending": {"confirmed", "cancelled"},
        "confirmed": {"packed", "cancelled"},
        "packed": {"shipped", "cancelled"},
        "shipped": {"out_for_delivery", "delivered", "cancelled"},
        "out_for_delivery": {"delivered", "cancelled"},
        "delivered": {"refunded"},
    }
    if new_status not in allowed.get(order.status, set()):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Cannot move order from {order.status} to {new_status}")
    order.status = new_status
    if tracking:
        order.tracking_number = tracking
    if new_status == "cancelled":
        return cancel_order(db, order)
    if new_status == "refunded" and order.payment and order.payment.status == "paid":
        order.payment.status = "refunded"
    db.commit()
    db.refresh(order)
    return order


def within_hours(dt, hours: int) -> bool:
    return dt is not None and utcnow() - dt <= timedelta(hours=hours)
