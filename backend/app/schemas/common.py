"""Shared response schemas."""
from typing import Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class Message(BaseModel):
    message: str


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    pages: int


class ProductSummary(BaseModel):
    """Shared product summary fields used across cart/order/wishlist payloads."""
    id: int
    name: str
    slug: str
    price: float
    discount_percent: float
    final_price: float
    image: str | None = None
    stock: int
