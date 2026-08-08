"""Cart schemas."""
from pydantic import BaseModel, Field

from app.schemas.common import ProductSummary


class CartItemIn(BaseModel):
    product_id: int
    quantity: int = Field(default=1, ge=1, le=999)
    saved_for_later: bool = False


class CartUpdateIn(BaseModel):
    quantity: int | None = Field(default=None, ge=0, le=999)  # 0 removes
    saved_for_later: bool | None = None


class CartLine(BaseModel):
    product: ProductSummary
    quantity: int
    saved_for_later: bool


class CartOut(BaseModel):
    session_id: str | None = None
    lines: list[CartLine]
    subtotal: float
    discount: float = 0
    shipping: float = 0
    tax: float = 0
    grand_total: float
    item_count: int


class MergeCartIn(BaseModel):
    session_id: str | None = None
