"""Order schemas."""
from datetime import datetime

from pydantic import BaseModel, Field

from app.models.order import ORDER_STATUSES


class CheckoutIn(BaseModel):
    address_id: int | None = None  # required for customers with saved addresses
    shipping_address: dict | None = None  # inline address (name/phone/line1/city/state/postal_code/country/notes)
    coupon_code: str | None = None
    payment_method: str = Field(default="cod", pattern="^(stripe|razorpay|cod)$")
    notes: str | None = None
    session_id: str | None = None  # guest cart session


class OrderItemOut(BaseModel):
    product_id: int
    product_name: str
    product_sku: str
    product_image: str | None = None
    unit_price: float
    quantity: int
    line_total: float

    model_config = {"from_attributes": True}


class PaymentOut(BaseModel):
    method: str
    provider_ref: str | None = None
    status: str
    amount: float

    model_config = {"from_attributes": True}


class OrderOut(BaseModel):
    id: int
    order_number: str
    status: str
    subtotal: float
    discount: float
    tax: float
    shipping: float
    grand_total: float
    currency: str
    notes: str | None = None
    tracking_number: str | None = None
    placed_at: datetime
    item_count: int
    items: list[OrderItemOut] = []
    payment: PaymentOut | None = None
    shipping_address_snapshot: dict | None = None
    status_timeline: list[str] = []

    @property
    def placed_at_str(self) -> str:
        return self.placed_at.isoformat()

    model_config = {"from_attributes": True}


class OrderStatusUpdate(BaseModel):
    status: str = Field(pattern="|".join(ORDER_STATUSES))
    tracking_number: str | None = None
