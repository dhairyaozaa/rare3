"""Public catalog: categories, brands, products with search/filter/sort."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, selectinload

from app.api.deps import build_page
from app.core.database import get_db
from app.models.catalog import Brand, Category, Product
from app.schemas.catalog import BrandOut, CategoryOut, ProductOut

router = APIRouter(tags=["catalog"])

Db = Annotated[Session, Depends(get_db)]

SORT_MAP = {
    "popularity": (Product.rating_count.desc(), Product.avg_rating.desc()),
    "newest": (Product.created_at.desc(),),
    "price_asc": (Product.price.asc(),),
    "price_desc": (Product.price.desc(),),
    "discount": (Product.discount_percent.desc(),),
    "rating": (Product.avg_rating.desc(),),
}


def _product_query(db: Db, *, include_inactive: bool = False):
    q = db.query(Product).options(selectinload(Product.images), selectinload(Product.category), selectinload(Product.brand))
    if not include_inactive:
        q = q.filter(Product.is_active.is_(True))
    return q


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Db, include_inactive: bool = False):
    return _category_tree(db, include_inactive=include_inactive)


def _category_tree(db: Db, include_inactive: bool) -> list[CategoryOut]:
    q = db.query(Category)
    if not include_inactive:
        q = q.filter(Category.is_active.is_(True))
    cats = q.order_by(Category.sort_order, Category.name).all()
    # Build the tree with plain dicts — never touch ORM lazy-loaded collections.
    nodes: dict[int, dict] = {}
    for c in cats:
        nodes[c.id] = {
            "id": c.id,
            "name": c.name,
            "slug": c.slug,
            "description": c.description,
            "image_url": c.image_url,
            "sort_order": c.sort_order,
            "is_active": c.is_active,
            "parent_id": c.parent_id,
            "children": [],
        }
    roots: list[CategoryOut] = []
    for c in cats:
        node = nodes[c.id]
        if c.parent_id and c.parent_id in nodes:
            nodes[c.parent_id]["children"].append(node)
        else:
            roots.append(node)
    return roots


@router.get("/brands", response_model=list[BrandOut])
def list_brands(db: Db):
    return db.query(Brand).filter(Brand.is_active.is_(True)).order_by(Brand.name).all()


@router.get("/products")
def list_products(
    db: Db,
    q: str | None = None,
    category: str | None = None,
    brand: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    in_stock: bool | None = None,
    on_discount: bool | None = None,
    rating: float | None = Query(default=None, ge=0, le=5),
    featured: bool | None = None,
    trending: bool | None = None,
    bestseller: bool | None = None,
    sort: str = "popularity",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
):
    query = _product_query(db)
    if q:
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(Product.name.ilike(like), Product.short_description.ilike(like), Product.description.ilike(like), Product.sku.ilike(like))
        )
    if category:
        cat = db.query(Category).filter(Category.slug == category).first()
        if cat:
            subtree = [cat.id]
            stack = [c for c in cat.children]
            while stack:
                c = stack.pop()
                subtree.append(c.id)
                stack.extend(c.children)
            query = query.filter(Product.category_id.in_(subtree))
    if brand:
        query = query.join(Brand).filter(Brand.slug == brand)
    if min_price is not None:
        query = query.filter(Product.price >= min_price)
    if max_price is not None:
        query = query.filter(Product.price <= max_price)
    if in_stock is not None:
        query = query.filter((Product.stock > 0) == in_stock)
    if on_discount is not None:
        query = query.filter((Product.discount_percent > 0) == on_discount)
    if rating is not None:
        query = query.filter(Product.avg_rating >= rating)
    if featured is not None:
        query = query.filter(Product.is_featured == featured)
    if trending is not None:
        query = query.filter(Product.is_trending == trending)
    if bestseller is not None:
        query = query.filter(Product.is_bestseller == bestseller)

    total = query.count()
    order_cols = SORT_MAP.get(sort, SORT_MAP["popularity"])
    rows = query.order_by(*order_cols, Product.id.asc()).offset((page - 1) * page_size).limit(page_size).all()  # deterministic pagination
    items = [ProductOut.model_validate(p) for p in rows]
    return build_page(items, total, page, page_size)


@router.get("/products/suggest", response_model=list[ProductOut])
def suggest_products(db: Db, q: str, limit: int = Query(default=6, ge=1, le=12)):
    like = f"%{q.strip()}%"
    rows = (
        _product_query(db)
        .filter(or_(Product.name.ilike(like), Product.short_description.ilike(like), Product.brand.has(Brand.name.ilike(like))))
        .limit(limit)
        .all()
    )
    return [ProductOut.model_validate(p) for p in rows]


@router.get("/products/home")
def home_products(db: Db):
    featured = _product_query(db).filter(Product.is_featured.is_(True)).limit(8).all()
    trending = _product_query(db).filter(Product.is_trending.is_(True)).limit(8).all()
    bestsellers = _product_query(db).filter(Product.is_bestseller.is_(True)).limit(8).all()
    new_arrivals = _product_query(db).order_by(Product.created_at.desc()).limit(8).all()
    return {
        "featured": [ProductOut.model_validate(p) for p in featured],
        "trending": [ProductOut.model_validate(p) for p in trending],
        "bestsellers": [ProductOut.model_validate(p) for p in bestsellers],
        "new_arrivals": [ProductOut.model_validate(p) for p in new_arrivals],
    }


@router.get("/products/{slug}")
def get_product(slug: str, db: Db):
    product = db.query(Product).filter(Product.slug == slug).first()
    if not product or not product.is_active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    data = ProductOut.model_validate(product).model_dump()
    data["description"] = product.description
    data["specifications"] = product.specifications
    data["seo_title"] = product.seo_title
    data["seo_description"] = product.seo_description
    related = (
        _product_query(db)
        .filter(Product.category_id == product.category_id, Product.id != product.id)
        .order_by(Product.rating_count.desc())
        .limit(4)
        .all()
    )
    if len(related) < 4:
        extra = (
            _product_query(db)
            .filter(Product.id != product.id, ~Product.id.in_([p.id for p in related]))
            .order_by(Product.rating_count.desc())
            .limit(4 - len(related))
            .all()
        )
        related.extend(extra)
    data["related"] = [ProductOut.model_validate(p) for p in related]
    return data
