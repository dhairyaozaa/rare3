"""Payment schemas."""
from pydantic import BaseModel


class PaymentIntentOut(BaseModel):
    order_number: str
    method: str
    status: str  # ready | cod
    client_secret: str | None = None  # stripe
    razorpay_order_id: str | None = None  # razorpay
    razorpay_key_id: str | None = None
    amount: float
    currency: str


class PaymentConfirmIn(BaseModel):
    provider_ref: str
    order_number: str
