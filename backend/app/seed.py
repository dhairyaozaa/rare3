"""Idempotent seed: demo catalog, users, coupons, reviews + generated product SVG imagery.

The catalog is ORIGINAL Rare3 branding — category structure is inspired by the
supplied Ananta catalogue, but every name, SKU, price and description is written
from scratch for Rare3.
"""
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine, utcnow
from app.core.security import hash_password
from app.models.catalog import Brand, Category, Product, ProductImage
from app.models.inventory import Inventory, InventoryHistory
from app.models.marketing import Coupon, Notification, Review
from app.models.user import User
from app.api.services import slugify

# ================================================================ image gen
PALETTE = {
    "cream": "#f5f1e6",
    "cream_dark": "#e9e2d0",
    "leaf": "#2f6b3f",
    "leaf_light": "#5b9a63",
    "forest": "#14532d",
    "amber": "#d9a441",
    "ink": "#26332a",
    "sand": "#efe7d4",
}


def _leaf(scale: float = 1.0, color: str = "leaf") -> str:
    return (
        f'<g transform="translate({40 * scale} {40 * scale}) scale({scale})">'
        '<path d="M0 0 C 6 -10, 18 -12, 26 -6 C 34 0, 34 14, 22 22 C 10 30, -2 22, 0 8 Z" '
        f'fill="{PALETTE[color]}" opacity="0.9"/>'
        '<path d="M4 4 C 10 2, 18 4, 24 10" stroke="#f5f1e6" stroke-width="1.4" fill="none" opacity="0.7"/>'
        "</g>"
    )


def _shape(category_slug: str) -> str:
    g = PALETTE["leaf"]
    gl = PALETTE["leaf_light"]
    f = PALETTE["forest"]
    a = PALETTE["amber"]
    if category_slug == "plates":
        return (
            f'<ellipse cx="200" cy="180" rx="150" ry="60" fill="{g}"/>'
            f'<ellipse cx="200" cy="178" rx="132" ry="52" fill="{gl}"/>'
            f'<ellipse cx="200" cy="176" rx="100" ry="40" fill="{PALETTE["cream"]}"/>'
            f'<ellipse cx="200" cy="178" rx="70" ry="28" fill="{f}"/>'
        )
    if category_slug == "bowls":
        return (
            f'<path d="M 90 160 A 110 110 0 0 1 310 160 Z" fill="{g}"/>'
            f'<path d="M 105 158 A 95 95 0 0 1 295 158 Z" fill="{gl}"/>'
            f'<ellipse cx="200" cy="156" rx="95" ry="30" fill="{PALETTE["cream"]}"/>'
            f'<ellipse cx="200" cy="156" rx="60" ry="18" fill="{f}"/>'
        )
    if category_slug in ("containers", "clamshells", "meal-trays", "trays"):
        return (
            f'<rect x="60" y="100" width="280" height="150" rx="16" fill="{g}"/>'
            f'<rect x="76" y="116" width="248" height="118" rx="10" fill="{gl}"/>'
            f'<rect x="76" y="116" width="248" height="34" rx="10" fill="{f}"/>'
            f'<circle cx="200" cy="120" r="6" fill="{PALETTE["cream"]}"/>'
            f'<rect x="92" y="166" width="88" height="52" rx="8" fill="{PALETTE["cream"]}"/>'
            f'<rect x="220" y="166" width="88" height="52" rx="8" fill="{PALETTE["cream"]}"/>'
        )
    if category_slug in ("dip-cups", "glasses-lids"):
        return (
            f'<path d="M 150 90 L 250 90 L 240 230 L 160 230 Z" fill="{g}"/>'
            f'<path d="M 160 100 L 240 100 L 232 216 L 168 216 Z" fill="{gl}"/>'
            f'<ellipse cx="200" cy="90" rx="50" ry="14" fill="{f}"/>'
            f'<ellipse cx="200" cy="90" rx="36" ry="10" fill="{PALETTE["cream"]}"/>'
            f'<rect x="180" y="150" width="40" height="3" rx="1.5" fill="{PALETTE["cream"]}"/>'
        )
    return (
        f'<circle cx="200" cy="180" r="120" fill="{g}"/>'
        f'<circle cx="200" cy="180" r="90" fill="{gl}"/>'
        f'<circle cx="200" cy="180" r="55" fill="{PALETTE["cream"]}"/>'
    )


def product_svg(name: str, category_slug: str) -> str:
    """A tidy branded placeholder illustration, unique per product."""
    shape = _shape(category_slug)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="{PALETTE['cream']}"/>
<stop offset="1" stop-color="{PALETTE['cream_dark']}"/>
</linearGradient>
</defs>
<rect width="400" height="400" fill="url(#bg)"/>
<circle cx="200" cy="200" r="188" fill="{PALETTE['sand']}" opacity="0.5"/>
<circle cx="200" cy="200" r="172" fill="none" stroke="{PALETTE['amber']}" stroke-width="2" stroke-dasharray="4 6" opacity="0.6"/>
{_leaf(3.2, 'leaf')}
{shape}
<text x="200" y="330" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="700" fill="{PALETTE['ink']}">{name}</text>
<text x="200" y="356" text-anchor="middle" font-family="Verdana, sans-serif" font-size="11" letter-spacing="3" fill="{PALETTE['forest']}">100% BAGASSE · COMPOSTABLE</text>
</svg>"""


# ================================================================ catalog
def _cat(name: str, slug: str, description: str, image: str | None = None, parent: Category | None = None, sort: int = 0) -> Category:
    return Category(name=name, slug=slug, description=description, parent_id=parent.id if parent else None, image_url=image, sort_order=sort)


def _p(
    name: str,
    category: Category,
    brand: Brand,
    price: float,
    pcs_box: int,
    weight_g: float,
    dims: str,
    discount: float = 0,
    stock: int = 500,
    sku: str | None = None,
    featured: bool = False,
    trending: bool = False,
    bestseller: bool = False,
    desc: str | None = None,
    short: str | None = None,
) -> Product:
    slug = slugify(name)
    material = "100% sugarcane bagasse · compostable · microwavable"
    short = short or f"Premium compostable {category.name.lower()[:-1] if category.name.endswith('s') else category.name.lower()} — {material}."
    desc = desc or (
        f"Made from 100% sugarcane bagasse with a 90%-dried pulp process for a long, fungus-free shelf life. "
        f"Treated with food-safe oil and water barriers so it holds hot meals and liquids with confidence. "
        f"Microwave-safe, refrigerable, and fully compostable — the responsible choice for everyday dining and foodservice."
    )
    specs = {
        "Material": "100% sugarcane bagasse",
        "Pieces per box": pcs_box,
        "Unit weight": f"{weight_g} g",
        "Dimensions": dims,
        "Oil & water resistant": "Yes",
        "Microwave safe": "Yes",
        "Compostable": "Yes (industrial & home)",
    }
    return Product(
        name=name,
        slug=slug,
        sku=sku or f"R3-{category.slug[:2].upper()}-{pcs_box}",
        category=category,
        brand=brand,
        price=price,
        discount_percent=discount,
        stock=stock,
        low_stock_threshold=10,
        short_description=short,
        description=desc,
        specifications=specs,
        is_featured=featured,
        is_trending=trending,
        is_bestseller=bestseller,
        seo_title=f"{name} | Rare3 Compostable Tableware",
        seo_description=short,
    )


def seed_products(db: Session) -> list[Product]:
    if db.query(Product).count() > 0:
        return db.query(Product).all()

    terraline = Brand(name="TerraLine", slug="terraline", description="Everyday compostable tableware for home and café.")
    verde = Brand(name="Verde", slug="verde", description="Premium plant-based tableware for restaurants and events.")
    db.add_all([terraline, verde])
    db.flush()

    # Only create a few categories for dummy products
    plates = _cat("Plates", "plates", "Strong, elegant plates for every table.", sort=1)
    bowls = _cat("Bowls", "bowls", "Soups, salads, noodles and burrito bowls.", sort=2)
    containers = _cat("Containers", "containers", "Leak-resistant containers with lids.", sort=3)
    cups = _cat("Cups", "cups", "Cups and glasses for every pour.", sort=4)
    db.add_all([plates, bowls, containers, cups])
    db.flush()

    products: list[Product] = []
    add = products.append

    # ---------------- DUMMY PLATES ----------------
    add(_p("Classic 9\" Dinner Plate", plates, terraline, 840, 500, 13.5, "Ø 220 mm · 18 mm high", bestseller=True, short="Our most popular plate — sturdy 9-inch dinner plate for everyday use."))
    add(_p("Party 12\" Serving Plate", plates, verde, 2150, 500, 26.0, "Ø 295 mm · 25 mm high", featured=True, discount=15, short="Large 12-inch plate perfect for parties and catering events."))
    add(_p("Kids 6\" Snack Plate", plates, terraline, 650, 1000, 6.0, "Ø 155 mm · 15 mm high", short="Small 6-inch plate ideal for snacks and kids' meals."))

    # ---------------- DUMMY BOWLS ----------------
    add(_p("Soup Bowl 12 oz", bowls, terraline, 990, 1000, 7.5, "Ø 135 mm · 56 mm high", trending=True, short="Perfect for soups, ramen, and hot meals."))
    add(_p("Salad Bowl 16 oz", bowls, verde, 1350, 1000, 11.0, "Ø 146 mm · 56 mm high", featured=True, short="Large salad bowl for fresh greens and grain bowls."))

    # ---------------- DUMMY CONTAINERS ----------------
    add(_p("Takeaway Container 500 ml", containers, terraline, 1280, 1000, 13.0, "Ø 159 mm · 47 mm high", bestseller=True, discount=10, short="Round takeaway container with secure lid."))
    add(_p("Food Box 750 ml", containers, terraline, 1420, 1000, 15.0, "Ø 159 mm · 67 mm high", short="Deep container for larger portions and meal prep."))

    # ---------------- DUMMY CUPS ----------------
    add(_p("Cold Drink Cup 250 ml", cups, verde, 1980, 1000, 8.75, "Ø 75 mm · 250 ml", featured=True, short="Eco-friendly cup for cold beverages and smoothies."))

    # Build inventory + images
    upload_root = Path(__file__).resolve().parents[2] / "uploads" / "products"
    upload_root.mkdir(parents=True, exist_ok=True)
    for idx, product in enumerate(products):
        product.sku = f"R3-{product.category.slug[:3].upper()}-{100 + idx}"
        db.add(product)
        db.flush()
        inv = Inventory(product_id=product.id, quantity=product.stock, low_stock_threshold=product.low_stock_threshold)
        db.add(inv)
        db.add(InventoryHistory(product_id=product.id, delta=product.stock, reason="initial", note="Catalog seed"))
        svg = product_svg(product.name, product.category.slug)
        fname = f"{product.slug}.svg"
        (upload_root / fname).write_text(svg, encoding="utf-8")
        url = f"/uploads/products/{fname}"
        db.add(ProductImage(product_id=product.id, url=url, alt=product.name, sort_order=0, is_primary=True))

    db.commit()
    return products


# ================================================================== seeding
def seed_users(db: Session) -> None:
    if db.query(User).filter(User.role == "admin").count() == 0:
        db.add(
            User(
                email="admin@rare3.com",
                full_name="Rare3 Admin",
                role="admin",
                hashed_password=hash_password("admin123"),
            )
        )
    if db.query(User).filter(User.email == "demo@rare3.com").count() == 0:
        db.add(
            User(
                email="demo@rare3.com",
                full_name="Demo Customer",
                phone="+91 98765 43210",
                hashed_password=hash_password("customer123"),
            )
        )
    db.commit()


def seed_coupons(db: Session) -> None:
    if db.query(Coupon).count() == 0:
        db.add_all(
            [
                Coupon(code="WELCOME10", type="percent", value=10, min_order_amount=999, max_discount=500, usage_limit=500),
                Coupon(code="GREEN25", type="percent", value=25, min_order_amount=2499, max_discount=1500, usage_limit=200),
                Coupon(code="BULK500", type="fixed", value=500, min_order_amount=4999, usage_limit=100),
            ]
        )
        db.commit()


def seed_reviews(db: Session, products: list[Product]) -> None:
    if db.query(Review).count() > 0:
        return
    demo = db.query(User).filter(User.email == "demo@rare3.com").first()
    admin = db.query(User).filter(User.role == "admin").first()
    if not demo or not admin:
        return
    # Create reviews ensuring unique product_id + user_id combinations
    review_data = [
        (0, demo.id, 5, "Rock solid for events", "Used these for a 300-cover catered dinner — zero warping, zero leaks. Guests kept asking where the plates were from."),
        (1, admin.id, 4, "Genuinely premium feel", "Surprisingly sturdy for a disposable. The finish is smooth and the oil barrier actually works."),
        (2, demo.id, 5, "Our café standard now", "We switched all takeaway to these bowls. Hot ramen for 20 minutes, no sag, no complaints."),
        (3, admin.id, 4, "Great for delivery", "Lids click on securely. Cold food stays cold and nothing leaks in transit."),
        (4, demo.id, 5, "Compostable and beautiful", "Love that we can tell customers it's 100% bagasse. Presentation is a big upgrade over plastic."),
    ]
    for product_idx, user_id, rating, title, body in review_data:
        if product_idx < len(products):
            product = products[product_idx]
            # Check if this user already reviewed this product
            existing = db.query(Review).filter(
                Review.product_id == product.id,
                Review.user_id == user_id
            ).first()
            if not existing:
                db.add(
                    Review(
                        product_id=product.id,
                        user_id=user_id,
                        rating=rating,
                        title=title,
                        body=body,
                        is_approved=True,
                    )
                )
    db.commit()
    # recompute ratings
    from app.api.v1.reviews import _recompute_rating

    for product in products:
        if any(r.product_id == product.id for r in db.query(Review).filter(Review.product_id == product.id).all()):
            _recompute_rating(db, product)


def seed_notifications(db: Session) -> None:
    admin = db.query(User).filter(User.role == "admin").first()
    if admin and db.query(Notification).filter(Notification.user_id == admin.id).count() == 0:
        db.add(
            Notification(
                user_id=admin.id,
                type="info",
                title="Welcome to the Rare3 dashboard",
                body="Stock, orders and reviews are managed here. Low-stock alerts appear when inventory drops below threshold.",
            )
        )
        db.commit()


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_users(db)
        products = seed_products(db)
        seed_coupons(db)
        seed_reviews(db, products)
        seed_notifications(db)
        total = db.query(Product).count()
        print(f"Seeded {total} products | admin@rare3.com / admin123 | demo@rare3.com / customer123")
    finally:
        db.close()


if __name__ == "__main__":
    main()
