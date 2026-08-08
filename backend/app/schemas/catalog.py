"""Catalog schemas: categories, brands, products."""
from pydantic import BaseModel, Field


# --------------------------------------------------------------- categories
class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str | None = None
    image_url: str | None = None
    sort_order: int = 0
    is_active: bool = True
    parent_id: int | None = None
    children: list["CategoryOut"] = []

    model_config = {"from_attributes": True}


class CategoryIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    parent_id: int | None = None
    description: str | None = None
    image_url: str | None = None
    sort_order: int = 0
    is_active: bool = True


# ------------------------------------------------------------------- brands
class BrandOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str | None = None
    logo_url: str | None = None
    is_active: bool = True

    model_config = {"from_attributes": True}


class BrandIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str | None = None
    logo_url: str | None = None
    is_active: bool = True


# ------------------------------------------------------------------ products
class ProductImageOut(BaseModel):
    id: int
    url: str
    alt: str | None = None
    sort_order: int = 0
    is_primary: bool = False

    model_config = {"from_attributes": True}


class ProductBase(BaseModel):
    category_id: int | None = None
    brand_id: int | None = None
    name: str = Field(min_length=3, max_length=200)
    sku: str = Field(min_length=2, max_length=60)
    short_description: str | None = None
    description: str | None = None
    specifications: dict | None = None
    price: float = Field(gt=0)
    discount_percent: float = Field(default=0, ge=0, le=90)
    stock: int = Field(default=0, ge=0)
    low_stock_threshold: int = Field(default=10, ge=0)
    is_featured: bool = False
    is_trending: bool = False
    is_bestseller: bool = False
    is_active: bool = True
    seo_title: str | None = None
    seo_description: str | None = None


class ProductCreate(ProductBase):
    slug: str | None = None  # auto-generated when omitted
    images: list[str] = []  # public URLs (already uploaded)


class ProductUpdate(BaseModel):
    category_id: int | None = None
    brand_id: int | None = None
    name: str | None = None
    slug: str | None = None
    sku: str | None = None
    short_description: str | None = None
    description: str | None = None
    specifications: dict | None = None
    price: float | None = Field(default=None, gt=0)
    discount_percent: float | None = Field(default=None, ge=0, le=90)
    stock: int | None = Field(default=None, ge=0)
    low_stock_threshold: int | None = Field(default=None, ge=0)
    is_featured: bool | None = None
    is_trending: bool | None = None
    is_bestseller: bool | None = None
    is_active: bool | None = None
    seo_title: str | None = None
    seo_description: str | None = None


class ProductOut(ProductBase):
    id: int
    slug: str
    currency: str
    avg_rating: float = 0
    rating_count: int = 0
    final_price: float
    is_in_stock: bool
    primary_image: str | None = None
    category_name: str | None = None
    category_slug: str | None = None
    brand_name: str | None = None
    images: list[ProductImageOut] = []

    model_config = {"from_attributes": True}


class ProductDetail(ProductOut):
    created_at: str | None = None
