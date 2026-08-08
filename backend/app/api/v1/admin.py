"""Admin panel: dashboard, products, inventory, orders, categories, coupons, users, reviews."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, selectinload

from app.api.deps import build_page, require_admin
from app.api.services import apply_order_status, notify_admins, slugify
from app.core.database import get_db, utcnow
from app.models.catalog import Brand, Category, Product, ProductImage
from app.models.inventory import Inventory, InventoryHistory
from app.models.marketing import Coupon, Notification, Review
from app.models.order import Order
from app.models.user import User
from app.schemas.catalog import BrandIn, BrandOut, CategoryIn, CategoryOut, ProductCreate, ProductOut, ProductUpdate
from app.schemas.common import Message
from app.schemas.coupon import CouponIn, CouponOut
from app.schemas.order import OrderOut, OrderStatusUpdate
from app.schemas.review import ReviewModeration
from app.schemas.user import DashboardStats

router = APIRouter(prefix="/admin", tags=["admin"])
Admin = Annotated[User, Depends(require_admin)]
Db = Annotated[Session, Depends(get_db)]


def _serialize_order(order: Order) -> dict:
    from app.api.v1.orders import _serialize

    return _serialize(order)


# ------------------------------------------------------------------ dashboard
@router.get("/dashboard", response_model=DashboardStats)
def dashboard(db: Db, admin: Admin):
    paid = [Order.status.in_(("confirmed", "packed", "shipped", "out_for_delivery", "delivered"))]
    total_sales = db.query(func.coalesce(func.sum(Order.grand_total), 0)).filter(*paid).scalar() or 0
    revenue = db.query(func.coalesce(func.sum(Order.grand_total), 0)).filter(Order.status == "delivered").scalar() or 0
    low_stock = db.query(Inventory).filter(Inventory.quantity <= Inventory.low_stock_threshold).count()
    return DashboardStats(
        total_sales=float(total_sales),
        total_orders=db.query(func.count(Order.id)).scalar(),
        revenue=float(revenue),
        total_products=db.query(func.count(Product.id)).scalar(),
        total_users=db.query(func.count(User.id)).filter(User.role == "customer").scalar(),
        low_stock_products=low_stock,
        pending_orders=db.query(func.count(Order.id)).filter(Order.status == "pending").scalar(),
    )


@router.get("/dashboard/orders", response_model=list[dict])
def recent_orders(db: Db, admin: Admin, limit: int = 8):
    rows = db.query(Order).order_by(Order.placed_at.desc()).limit(limit).all()
    return [_serialize_order(o) for o in rows]


@router.get("/dashboard/chart")
def sales_chart(db: Db, admin: Admin, days: int = Query(default=14, ge=1, le=90)):
    from app.core.database import utcnow
    from datetime import timedelta

    start = utcnow() - timedelta(days=days)
    rows = (
        db.query(func.date(Order.placed_at), func.coalesce(func.sum(Order.grand_total), 0), func.count(Order.id))
        .filter(Order.placed_at >= start, Order.status.notin_(("cancelled", "refunded")))
        .group_by(func.date(Order.placed_at))
        .all()
    )
    return [{"date": str(r[0]), "revenue": float(r[1]), "orders": r[2]} for r in rows]


@router.get("/dashboard/low-stock", response_model=list[ProductOut])
def low_stock(db: Db, admin: Admin):
    rows = (
        db.query(Product)
        .join(Inventory)
        .filter(Inventory.quantity <= Inventory.low_stock_threshold)
        .options(selectinload(Product.images), selectinload(Product.category), selectinload(Product.brand))
        .order_by(Inventory.quantity.asc())
        .limit(20)
        .all()
    )
    return [ProductOut.model_validate(p) for p in rows]


# ------------------------------------------------------------------- products
@router.get("/products")
def admin_products(
    db: Db,
    admin: Admin,
    q: str | None = None,
    category: int | None = None,
    stock_status: str | None = None,  # in_stock | out_of_stock | low
    page: int = 1,
    page_size: int = Query(default=20, ge=1, le=100),
):
    query = db.query(Product).options(selectinload(Product.images), selectinload(Product.category), selectinload(Product.brand))
    if q:
        like = f"%{q}%"
        query = query.filter(or_(Product.name.ilike(like), Product.sku.ilike(like)))
    if category:
        query = query.filter(Product.category_id == category)
    if stock_status == "in_stock":
        query = query.filter(Product.stock > 0)
    elif stock_status == "out_of_stock":
        query = query.filter(Product.stock <= 0)
    elif stock_status == "low":
        query = query.join(Inventory).filter(Inventory.quantity <= Inventory.low_stock_threshold)
    total = query.count()
    rows = query.order_by(Product.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return build_page([ProductOut.model_validate(p) for p in rows], total, page, page_size)


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, db: Db, admin: Admin):
    if db.query(Product).filter(Product.sku == payload.sku).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "SKU already exists")
    slug = payload.slug or slugify(payload.name)
    if db.query(Product).filter(Product.slug == slug).first():
        slug = f"{slug}-{db.query(func.count(Product.id)).filter(Product.slug.like(f'{slug}%')).scalar() + 1}"
    data = payload.model_dump(exclude={"images", "slug"})
    product = Product(**data, slug=slug)
    for i, url in enumerate(payload.images):
        product.images.append(ProductImage(url=url, sort_order=i, is_primary=i == 0))
    db.add(product)
    db.add(Inventory(product=product, quantity=payload.stock, low_stock_threshold=payload.low_stock_threshold))
    db.flush()
    db.add(InventoryHistory(product_id=product.id, delta=payload.stock, reason="initial", note="Product created"))
    db.commit()
    db.refresh(product)
    return product


@router.get("/products/{product_id}", response_model=ProductOut)
def admin_get_product(product_id: int, db: Db, admin: Admin):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    return product


@router.patch("/products/{product_id}", response_model=ProductOut)
def update_product(product_id: int, payload: ProductUpdate, db: Db, admin: Admin):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    data = payload.model_dump(exclude_unset=True)
    if "slug" in data and data["slug"]:
        data["slug"] = slugify(data["slug"])
    for k, v in data.items():
        if k == "stock":
            continue  # handled via inventory endpoint
        setattr(product, k, v)
    db.commit()
    db.refresh(product)
    return product


@router.delete("/products/{product_id}", response_model=Message)
def delete_product(product_id: int, db: Db, admin: Admin):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    db.delete(product)
    db.commit()
    return Message(message="Product deleted")


@router.post("/products/{product_id}/images", response_model=ProductOut)
def add_product_images(product_id: int, payload: dict, db: Db, admin: Admin):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    urls: list[str] = payload.get("urls", [])
    next_order = max((i.sort_order for i in product.images), default=-1) + 1
    for url in urls:
        product.images.append(ProductImage(url=url, sort_order=next_order, is_primary=not product.images))
        next_order += 1
    db.commit()
    db.refresh(product)
    return product


@router.delete("/products/{product_id}/images/{image_id}", response_model=ProductOut)
def delete_product_image(product_id: int, image_id: int, db: Db, admin: Admin):
    img = db.get(ProductImage, image_id)
    if not img or img.product_id != product_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")
    db.delete(img)
    db.commit()
    db.refresh(db.get(Product, product_id))
    return db.get(Product, product_id)


# ------------------------------------------------------------------ inventory
@router.post("/products/{product_id}/inventory/restock", response_model=Message)
def restock(product_id: int, payload: dict, db: Db, admin: Admin):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    qty = int(payload.get("quantity", 0))
    if qty <= 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Quantity must be positive")
    if product.inventory is None:
        product.inventory = Inventory(product_id=product_id, quantity=0, low_stock_threshold=product.low_stock_threshold)
    product.inventory.quantity += qty
    product.stock = product.inventory.quantity
    db.add(InventoryHistory(product_id=product_id, delta=qty, reason="restock", note=payload.get("note")))
    db.commit()
    return Message(message=f"Stock updated to {product.inventory.quantity}")


@router.get("/products/{product_id}/inventory/history")
def inventory_history(product_id: int, db: Db, admin: Admin, limit: int = 50):
    rows = (
        db.query(InventoryHistory)
        .filter(InventoryHistory.product_id == product_id)
        .order_by(InventoryHistory.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "delta": r.delta,
            "reason": r.reason,
            "note": r.note,
            "order_id": r.order_id,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


# -------------------------------------------------------------------- orders
@router.get("/orders")
def admin_orders(
    db: Db,
    admin: Admin,
    q: str | None = None,
    status_filter: str | None = None,
    page: int = 1,
    page_size: int = Query(default=15, ge=1, le=100),
):
    query = db.query(Order).join(User, Order.user_id == User.id).options(selectinload(Order.items), selectinload(Order.payment))
    if q:
        like = f"%{q}%"
        query = query.filter(or_(Order.order_number.ilike(like), User.full_name.ilike(like), User.email.ilike(like)))
    if status_filter:
        query = query.filter(Order.status == status_filter)
    total = query.count()
    rows = query.order_by(Order.placed_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return build_page([_serialize_order(o) for o in rows], total, page, page_size)


@router.get("/orders/{order_number}")
def admin_order_detail(order_number: str, db: Db, admin: Admin):
    order = (
        db.query(Order)
        .filter(Order.order_number == order_number)
        .options(selectinload(Order.items), selectinload(Order.payment))
        .first()
    )
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    return _serialize_order(order)


@router.patch("/orders/{order_number}/status", response_model=OrderOut)
def update_order_status(order_number: str, payload: OrderStatusUpdate, db: Db, admin: Admin):
    order = db.query(Order).filter(Order.order_number == order_number).first()
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    updated = apply_order_status(db, order, payload.status, payload.tracking_number)
    customer = db.get(User, order.user_id)
    if customer:
        notify_admins(db, "order", "Order updated", f"Order {order.order_number} is now {updated.status}")
        from app.api.services import notify_user

        notify_user(db, customer, "order", f"Order {updated.status}", f"Your order {order.order_number} is now {updated.status}.")
        db.commit()
    return _serialize_order(updated)


# ---------------------------------------------------------------- categories
@router.get("/categories")
def admin_categories(db: Db, admin: Admin, include_inactive: bool = True):
    return _category_tree(db, include_inactive=include_inactive)


def _category_tree(db: Db, include_inactive: bool) -> list[dict]:
    q = db.query(Category)
    if not include_inactive:
        q = q.filter(Category.is_active.is_(True))
    cats = q.order_by(Category.sort_order, Category.name).all()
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
    roots: list[dict] = []
    for c in cats:
        node = nodes[c.id]
        if c.parent_id and c.parent_id in nodes:
            nodes[c.parent_id]["children"].append(node)
        else:
            roots.append(node)
    return roots


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(payload: CategoryIn, db: Db, admin: Admin):
    if db.query(Category).filter(Category.slug == slugify(payload.name)).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Category name already exists")
    cat = Category(**payload.model_dump(), slug=slugify(payload.name))
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.patch("/categories/{category_id}", response_model=CategoryOut)
def update_category(category_id: int, payload: CategoryIn, db: Db, admin: Admin):
    cat = db.get(Category, category_id)
    if not cat:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Category not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(cat, k, v)
    if "name" in payload.model_dump(exclude_unset=True):
        cat.slug = slugify(payload.name)
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/categories/{category_id}", response_model=Message)
def delete_category(category_id: int, db: Db, admin: Admin):
    cat = db.get(Category, category_id)
    if not cat:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Category not found")
    if cat.children:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Remove child categories first")
    db.delete(cat)
    db.commit()
    return Message(message="Category deleted")


# -------------------------------------------------------------------- brands
@router.get("/brands", response_model=list[BrandOut])
def admin_brands(db: Db, admin: Admin):
    return db.query(Brand).order_by(Brand.name).all()


@router.post("/brands", response_model=BrandOut, status_code=status.HTTP_201_CREATED)
def create_brand(payload: BrandIn, db: Db, admin: Admin):
    brand = Brand(**payload.model_dump(), slug=slugify(payload.name))
    db.add(brand)
    db.commit()
    db.refresh(brand)
    return brand


@router.patch("/brands/{brand_id}", response_model=BrandOut)
def update_brand(brand_id: int, payload: BrandIn, db: Db, admin: Admin):
    brand = db.get(Brand, brand_id)
    if not brand:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Brand not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(brand, k, v)
    db.commit()
    db.refresh(brand)
    return brand


@router.delete("/brands/{brand_id}", response_model=Message)
def delete_brand(brand_id: int, db: Db, admin: Admin):
    brand = db.get(Brand, brand_id)
    if not brand:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Brand not found")
    db.delete(brand)
    db.commit()
    return Message(message="Brand deleted")


# -------------------------------------------------------------------- coupons
@router.get("/coupons", response_model=list[CouponOut])
def admin_coupons(db: Db, admin: Admin):
    return db.query(Coupon).order_by(Coupon.created_at.desc()).all()


@router.post("/coupons", response_model=CouponOut, status_code=status.HTTP_201_CREATED)
def create_coupon(payload: CouponIn, db: Db, admin: Admin):
    from datetime import datetime

    data = payload.model_dump()
    data["code"] = payload.code.strip().upper()
    if db.query(Coupon).filter(Coupon.code == data["code"]).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Coupon code already exists")
    for key in ("starts_at", "expires_at"):
        if data.get(key):
            data[key] = datetime.fromisoformat(str(data[key]).replace("Z", "+00:00"))
        else:
            data[key] = None
    coupon = Coupon(**data)
    db.add(coupon)
    db.commit()
    db.refresh(coupon)
    return coupon


@router.patch("/coupons/{coupon_id}", response_model=CouponOut)
def update_coupon(coupon_id: int, payload: CouponIn, db: Db, admin: Admin):
    coupon = db.get(Coupon, coupon_id)
    if not coupon:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Coupon not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(coupon, k, v)
    db.commit()
    db.refresh(coupon)
    return coupon


@router.delete("/coupons/{coupon_id}", response_model=Message)
def delete_coupon(coupon_id: int, db: Db, admin: Admin):
    coupon = db.get(Coupon, coupon_id)
    if not coupon:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Coupon not found")
    db.delete(coupon)
    db.commit()
    return Message(message="Coupon deleted")


# --------------------------------------------------------------------- users
@router.get("/users")
def admin_users(db: Db, admin: Admin, q: str | None = None, page: int = 1, page_size: int = 20):
    query = db.query(User).filter(User.role == "customer")
    if q:
        like = f"%{q}%"
        query = query.filter(or_(User.email.ilike(like), User.full_name.ilike(like)))
    total = query.count()
    rows = query.order_by(User.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    items = []
    for u in rows:
        order_count, spend = (
            db.query(func.count(Order.id), func.coalesce(func.sum(Order.grand_total), 0))
            .filter(Order.user_id == u.id, Order.status.in_(("confirmed", "packed", "shipped", "out_for_delivery", "delivered")))
            .first()
        )
        items.append(
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "phone": u.phone,
                "is_active": u.is_active,
                "created_at": u.created_at.isoformat(),
                "order_count": order_count,
                "total_spend": float(spend),
            }
        )
    return build_page(items, total, page, page_size)


@router.patch("/users/{user_id}/status", response_model=Message)
def toggle_user(user_id: int, payload: dict, db: Db, admin: Admin):
    user = db.get(User, user_id)
    if not user or user.role != "customer":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Customer not found")
    user.is_active = bool(payload.get("is_active", not user.is_active))
    db.commit()
    return Message(message="Customer updated")


# ------------------------------------------------------------------ reviews
@router.get("/reviews")
def admin_reviews(db: Db, admin: Admin, status_filter: str | None = None, page: int = 1, page_size: int = 20):
    query = db.query(Review).options(selectinload(Review.user))
    if status_filter == "pending":
        query = query.filter(Review.is_approved.is_(False))
    elif status_filter == "approved":
        query = query.filter(Review.is_approved.is_(True))
    total = query.count()
    rows = query.order_by(Review.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    items = [
        {
            "id": r.id,
            "product_id": r.product_id,
            "user_name": r.user.full_name,
            "rating": r.rating,
            "title": r.title,
            "body": r.body,
            "is_approved": r.is_approved,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
    return build_page(items, total, page, page_size)


@router.patch("/reviews/{review_id}/moderate", response_model=Message)
def moderate_review(review_id: int, payload: ReviewModeration, db: Db, admin: Admin):
    review = db.get(Review, review_id)
    if not review:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Review not found")
    review.is_approved = payload.is_approved
    review.admin_reviewed_at = utcnow()
    db.commit()
    from app.api.v1.reviews import _recompute_rating

    _recompute_rating(db, db.get(Product, review.product_id))
    return Message(message="Review updated")


@router.delete("/reviews/{review_id}", response_model=Message)
def admin_delete_review(review_id: int, db: Db, admin: Admin):
    review = db.get(Review, review_id)
    if not review:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Review not found")
    product_id = review.product_id
    db.delete(review)
    db.commit()
    from app.api.v1.reviews import _recompute_rating

    _recompute_rating(db, db.get(Product, product_id))
    return Message(message="Review deleted")
