"""Review schemas."""
from pydantic import BaseModel, Field


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: str | None = Field(default=None, max_length=120)
    body: str = Field(min_length=5, max_length=2000)
    images: list[str] = []


class ReviewOut(BaseModel):
    id: int
    product_id: int
    user_id: int
    user_name: str
    rating: int
    title: str | None = None
    body: str
    is_approved: bool
    created_at: str
    images: list[str] = []

    model_config = {"from_attributes": True}


class ReviewModeration(BaseModel):
    is_approved: bool
