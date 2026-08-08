"""Payment endpoints: create intent (stripe/razorpay/cod) and confirm.

Payments are optional at runtime — without provider keys, only Cash on Delivery
is served and the API reports it explicitly.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.api.services import confirm_order, notify_user
from app.core.config import settings
from app.core.database import get_db
from app.models.order import Order
from app.models.user import User
from app.schemas.payment import PaymentConfirmIn, PaymentIntentOut

router = APIRouter(prefix="/payments", tags=["payments"])

Db = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


def _get_order(db: Db, order_number: str, user: User) -> Order:
    order = (
        db.query(Order)
        .filter(Order.order_number == order_number)
        .options(selectinload(Order.payment))
        .first()
    )
    if not order or order.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    return order


@router.post("/intent/{order_number}", response_model=PaymentIntentOut)
def create_intent(order_number: str, db: Db, user: CurrentUser):
    order = _get_order(db, order_number, user)
    method = order.payment.method
    amount_paise = int(round(order.grand_total * 100))

    if method == "cod":
        return PaymentIntentOut(
            order_number=order.order_number,
            method="cod",
            status="ready",
            amount=float(order.grand_total),
            currency=order.currency,
        )

    if method == "stripe":
        if not settings.STRIPE_SECRET_KEY:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Stripe is not configured — use Cash on Delivery")
        import stripe

        stripe.api_key = settings.STRIPE_SECRET_KEY
        intent = stripe.PaymentIntent.create(
            amount=amount_paise,
            currency="inr",
            metadata={"order_number": order.order_number, "user": user.email},
        )
        order.payment.provider_ref = intent["id"]
        order.payment.raw = {"kind": "stripe_payment_intent"}
        db.commit()
        return PaymentIntentOut(
            order_number=order.order_number,
            method="stripe",
            status="ready",
            client_secret=intent["client_secret"],
            amount=float(order.grand_total),
            currency=order.currency,
        )

    if method == "razorpay":
        if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Razorpay is not configured — use Cash on Delivery")
        import razorpay

        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        rp_order = client.order.create(
            {"amount": amount_paise, "currency": "INR", "receipt": order.order_number, "notes": {"user": user.email}}
        )
        order.payment.provider_ref = rp_order["id"]
        db.commit()
        return PaymentIntentOut(
            order_number=order.order_number,
            method="razorpay",
            status="ready",
            razorpay_order_id=rp_order["id"],
            razorpay_key_id=settings.RAZORPAY_KEY_ID,
            amount=float(order.grand_total),
            currency=order.currency,
        )

    raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unsupported payment method")


@router.post("/confirm")
def confirm_payment(payload: PaymentConfirmIn, db: Db, user: CurrentUser):
    order = _get_order(db, payload.order_number, user)
    order.payment.provider_ref = payload.provider_ref
    confirm_order(db, order)
    notify_user(db, user, "order", "Payment received", f"Order {order.order_number} is confirmed.")
    return {"status": "confirmed", "order_number": order.order_number}


@router.post("/webhook/stripe")
async def stripe_webhook(request: Request, db: Db):
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")
    if settings.STRIPE_WEBHOOK_SECRET:
        import stripe

        event = stripe.Webhook.construct_event(payload, sig, settings.STRIPE_WEBHOOK_SECRET)
    else:
        import json

        event = json.loads(payload)  # dev fallback — never do this in production
    if event.get("type") == "payment_intent.succeeded":
        intent = event["data"]["object"]
        order = db.query(Order).filter(Order.order_number == intent["metadata"].get("order_number")).first()
        if order:
            confirm_order(db, order)
    return {"received": True}


@router.post("/webhook/razorpay")
async def razorpay_webhook(request: Request, db: Db):
    import json

    data = json.loads(await request.body())
    if data.get("event") == "payment.captured":
        payload = data["payload"]["payment"]["entity"]
        order = db.query(Order).filter(Order.order_number == payload.get("notes", {}).get("order_number")).first()
        if order:
            confirm_order(db, order)
    return {"received": True}
