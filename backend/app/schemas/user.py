"""User and address schemas."""
from pydantic import BaseModel, EmailStr, Field


class AddressBase(BaseModel):
    label: str = "Home"
    address_type: str = "shipping"
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=32)
    line1: str = Field(min_length=3, max_length=255)
    line2: str | None = None
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    postal_code: str = Field(min_length=3, max_length=20)
    country: str = "India"
    is_default: bool = False


class AddressIn(AddressBase):
    pass


class AddressOut(AddressBase):
    id: int

    model_config = {"from_attributes": True}


class UserOut(BaseModel):
    id: int
    email: EmailStr
    phone: str | None = None
    full_name: str
    role: str
    avatar_url: str | None = None
    is_active: bool

    model_config = {"from_attributes": True}


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = None
    avatar_url: str | None = None


class DashboardStats(BaseModel):
    total_sales: float
    total_orders: int
    revenue: float
    total_products: int
    total_users: int
    low_stock_products: int
    pending_orders: int
