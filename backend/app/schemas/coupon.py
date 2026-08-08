"""Coupon schemas."""
from pydantic import BaseModel, Field


class CouponIn(BaseModel):
    code: str = Field(min_length=3, max_length=40)
    type: str = Field(pattern="^(percent|fixed)$")
    value: float = Field(gt=0)
    min_order_amount: float = Field(default=0, ge=0)
    max_discount: float | None = Field(default=None, gt=0)
    usage_limit: int | None = Field(default=None, ge=1)
    starts_at: str | None = None
    expires_at: str | None = None
    is_active: bool = True


class CouponOut(CouponIn):
    id: int
    used_count: int = 0

    model_config = {"from_attributes": True}


class CouponApplyIn(BaseModel):
    code: str
    subtotal: float = Field(ge=0)


class CouponApplyOut(BaseModel):
    code: str
    discount: float
    type: str
