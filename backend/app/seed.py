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
    b2b = Brand(name="Rare3 B2B", slug="rare3-b2b", description="Bulk foodservice solutions for businesses.")
    db.add_all([terraline, verde, b2b])

    tableware = _cat("Tableware", "tableware", "Plates, bowls and serving essentials for every table.", sort=1)
    on_the_go = _cat("On the Go", "on-the-go", "Takeaway heroes for busy kitchens and delivery.", sort=2)
    foodservice = _cat("Foodservice", "foodservice", "High-volume trays built for cafeterias and catering.", sort=3)
    drinkware = _cat("Drinkware", "drinkware", "Cups, glasses and lids for every pour.", sort=4)
    db.add_all([tableware, on_the_go, foodservice, drinkware])
    db.flush()  # assign parent ids before creating children

    plates = _cat("Plates", "plates", "Strong, elegant plates from 6\" to 12\".", parent=tableware, sort=1)
    bowls = _cat("Bowls", "bowls", "Soups, salads, noodles and burrito bowls.", parent=tableware, sort=2)
    containers = _cat("Takeaway Containers", "containers", "Leak-resistant containers with lids.", parent=on_the_go, sort=1)
    clamshells = _cat("Clamshells", "clamshells", "Hinged boxes for burgers, wraps and meals.", parent=on_the_go, sort=2)
    dip_cups = _cat("Dip Cups & Small Cups", "dip-cups", "Sauce cups and petite cups.", parent=on_the_go, sort=3)
    trays = _cat("Trays", "trays", "Café and serving trays in every size.", parent=foodservice, sort=1)
    meal_trays = _cat("Meal Trays", "meal-trays", "Compartment meal trays and lids.", parent=foodservice, sort=2)
    glasses = _cat("Glasses & Lids", "glasses-lids", "Bagasse glasses and cup lids.", parent=drinkware, sort=1)
    db.add_all([plates, bowls, containers, clamshells, dip_cups, trays, meal_trays, glasses])
    db.flush()

    products: list[Product] = []
    add = products.append

    # ---------------- PLATES ----------------
    add(_p("Meadow 6\" Everyday Plate", plates, terraline, 850, 2000, 6.0, "Ø 155 mm · 15.9 mm high", discount=15, bestseller=True, short="Compact 6\" plate in a 2000-piece bulk box — perfect for snacks and side servings."))
    add(_p("Meadow 7\" Everyday Plate", plates, terraline, 780, 1000, 8.5, "Ø 180 mm · 17.4 mm high", discount=10, stock=1200))
    add(_p("Meadow 7\" QSR Plate", plates, terraline, 760, 1000, 8.5, "Ø 153 mm · 20 mm high", trending=True))
    add(_p("Grove 9\" Dinner Plate", plates, terraline, 840, 500, 13.5, "Ø 220 mm · 18 mm high", discount=10, bestseller=True))
    add(_p("Pavilion 10\" Serving Plate", plates, verde, 1250, 500, 16.5, "Ø 250 mm · 22 mm high", featured=True))
    add(_p("Summit 12\" Party Plate", plates, verde, 2150, 500, 26.0, "Ø 295 mm · 25 mm high", discount=20, featured=True))
    add(_p("Summit 12\" Extra-Duty Plate", plates, verde, 2350, 500, 24.0, "Ø 295 mm · 25 mm high"))
    add(_p("TriCell 9\" 3-Compartment Plate", plates, b2b, 980, 500, 15.0, "Ø 225 mm · 22 mm high", bestseller=True))
    add(_p("RoundTable 10\" 3CP Plate", plates, b2b, 1350, 500, 20.0, "Ø 257 mm · 23 mm high"))
    add(_p("QuadCell 11\" 4-Compartment Plate", plates, b2b, 1650, 500, 25.5, "Ø 273 mm · 28.5 mm high", trending=True))

    # ---------------- BOWLS ----------------
    add(_p("Petit 90 ml Sauce Bowl", bowls, terraline, 1180, 2000, 4.0, "Square · 25 mm high", discount=10))
    add(_p("Dona 150 ml Square Bowl", bowls, terraline, 1350, 3000, 4.5, "Square · 25 mm high", trending=True))
    add(_p("Willow 6 oz Soup Bowl", bowls, terraline, 990, 1500, 4.8, "Ø 93.5 mm · 45 mm high", bestseller=True))
    add(_p("Willow 7 oz Soup Bowl", bowls, terraline, 720, 1000, 6.0, "Ø 105 mm · 43.6 mm high"))
    add(_p("Willow 8 oz Soup Bowl", bowls, terraline, 830, 1000, 7.0, "Ø 115 mm · 51.6 mm high", discount=12))
    add(_p("Cove 12 oz (340 ml) Bowl", bowls, terraline, 1050, 2000, 7.5, "Ø 135 mm · 56 mm high", bestseller=True))
    add(_p("Cove 12 oz (360 ml) Bowl", bowls, terraline, 1080, 1000, 8.5, "Ø 150 mm · 56 mm high"))
    add(_p("Duna 16 oz Salad Bowl", bowls, verde, 1350, 1000, 11.0, "Ø 146 mm · 56 mm high", featured=True))
    add(_p("Ember 28 oz Burrito Bowl", bowls, verde, 2450, 600, 22.0, "Oval · 235 × 170 mm", featured=True))
    add(_p("Sip 12 oz Flat Lid", bowls, terraline, 480, 2000, 5.0, "Fits 12 oz bowls", short="Flat PET lid engineered to pair with Cove 12 oz bowls."))

    # ---------------- CONTAINERS ----------------
    add(_p("Orbit 500 ml Oval Container", containers, b2b, 1450, 1000, 15.5, "235 × 129 × 42 mm", bestseller=True))
    add(_p("Orbit 500 ml Oval Lid", containers, b2b, 1050, 1000, 12.0, "235 × 129 × 10.6 mm"))
    add(_p("Cargo 750 ml Rectangular Container", containers, b2b, 1620, 1000, 18.0, "175 × 155 × 54 mm", trending=True))
    add(_p("Cargo 750 ml Rectangular Lid", containers, b2b, 1150, 1000, 12.0, "175 × 155 × 10.6 mm"))
    add(_p("Halo 500 ml Round Takeaway", containers, terraline, 1280, 1000, 13.0, "Ø 159 mm · 47 mm high", discount=10, bestseller=True))
    add(_p("Halo 750 ml Round Takeaway", containers, terraline, 1420, 1000, 15.0, "Ø 159 mm · 67.5 mm high"))
    add(_p("Halo Common Lid (500/750 ml)", containers, terraline, 820, 1000, 9.0, "Ø 164 mm · 12.5 mm high"))

    # ---------------- CLAMSHELLS ----------------
    add(_p("Hinge 6×6 Clamshell", clamshells, b2b, 1880, 500, 20.0, "307 × 142 × 40 mm", bestseller=True, short="Hinged 6×6 box ideal for burgers and brunch plates."))
    add(_p("Hinge 9×6 Clamshell", clamshells, b2b, 2450, 250, 30.0, "284 × 230 × 40 mm"))
    add(_p("Quad 8×8 3CP Clamshell", clamshells, b2b, 2050, 200, 38.0, "205 × 205 × 40 mm", trending=True))
    add(_p("Hinge 9×9 Clamshell", clamshells, verde, 2980, 200, 43.0, "466 × 216 × 51.7 mm"))
    add(_p("Tri 9×9 3CP Clamshell", clamshells, verde, 3050, 200, 44.0, "232 × 228 × 51.7 mm", featured=True))
    add(_p("Duo 10×6 2CP Clamshell", clamshells, b2b, 2380, 250, 30.0, "250 × 160 × 40 mm"))

    # ---------------- DIP CUPS ----------------
    add(_p("SipDip 1 oz Sauce Cup", dip_cups, terraline, 1450, 5000, 1.8, "457 × 365 × 504 mm (pack)", discount=15, bestseller=True))
    add(_p("SipDip 2 oz Sauce Cup", dip_cups, terraline, 1520, 5000, 2.3, "457 × 365 × 504 mm (pack)"))
    add(_p("SipDip Bagasse Lid (1/2 oz)", dip_cups, terraline, 1250, 5000, 1.6, "505 × 410 × 504 mm (pack)"))
    add(_p("Sip 4 oz (110 ml) Cup", dip_cups, terraline, 1850, 3000, 3.8, "Ø 80 mm · 60 mm high"))
    add(_p("Sip 4 oz Paper Lid", dip_cups, terraline, 760, 2000, 2.2, "Ø 80 mm · 17 mm high"))

    # ---------------- TRAYS ----------------
    add(_p("GridLine 1D Café Tray", trays, terraline, 980, 1000, 8.5, "136 × 136 × 22.5 mm", bestseller=True))
    add(_p("GridLine 2D Café Tray", trays, terraline, 1080, 1000, 12.0, "210 × 135 × 22.4 mm"))
    add(_p("GridLine 3D Serving Tray", trays, terraline, 1250, 1000, 16.0, "220 × 140 × 25 mm", trending=True))
    add(_p("GridLine 4D Serving Tray", trays, terraline, 1450, 500, 20.0, "245 × 180 × 30 mm"))
    add(_p("Ridge 230 ml Oval Tray", trays, terraline, 950, 2000, 9.0, "220 × 84 × 25 mm"))
    add(_p("Boat 245 Food Boat Tray", trays, b2b, 1080, 1000, 9.5, "245 × 160 × 23 mm", discount=10))
    add(_p("Savor 7\" Square Smart Tray", trays, terraline, 890, 1500, 7.0, "136 × 136 × 22.5 mm"))

    # ---------------- MEAL TRAYS ----------------
    add(_p("Trio 3CP Meal Tray (B2B)", meal_trays, b2b, 2350, 500, 28.0, "243 × 197 × 34 mm", bestseller=True))
    add(_p("Trio 3CP Meal Tray Lid", meal_trays, b2b, 1750, 500, 21.0, "243 × 197 × 15.3 mm"))
    add(_p("Quartet 4CP Meal Tray", meal_trays, b2b, 2550, 500, 30.0, "280 × 216 × 34 mm", trending=True))
    add(_p("Quartet 4CP Meal Tray Lid", meal_trays, b2b, 2150, 500, 26.0, "280 × 216 × 14.1 mm"))
    add(_p("Quintet 5CP Meal Tray", meal_trays, b2b, 2850, 500, 34.0, "280 × 216 × 34.6 mm"))
    add(_p("Quintet 5CP Meal Tray Lid", meal_trays, b2b, 2050, 500, 25.0, "280 × 216 × 5.6 mm"))
    add(_p("Scholarly 5CP School Meal Tray", meal_trays, b2b, 2350, 500, 23.0, "264 × 213 × 25 mm"))
    add(_p("Sextet 6CP Meal Tray", meal_trays, b2b, 3050, 250, 38.0, "296 × 219.5 × 36 mm"))
    add(_p("Heptad 7CP Meal Tray", meal_trays, b2b, 3650, 250, 47.0, "340 × 240 × 30 mm", featured=True))
    add(_p("Octet 8CP Meal Tray (B2B)", meal_trays, b2b, 3150, 500, 40.0, "287 × 231 × 33.5 mm"))
    add(_p("Octet 8CP Meal Tray Lid", meal_trays, b2b, 2250, 500, 27.0, "287 × 231 × 14.7 mm"))

    # ---------------- GLASSES & LIDS ----------------
    add(_p("CupCap 80 mm Cup Lid", glasses, terraline, 1480, 2000, 4.0, "Ø 80 mm"))
    add(_p("CupCap 80 mm Flat Lid", glasses, terraline, 1350, 2000, 3.6, "Ø 80 mm · flat"))
    add(_p("CupCap 90 mm Cup Lid", glasses, terraline, 1550, 2000, 5.0, "Ø 90 mm"))
    add(_p("CupCap 90 mm Flat Lid", glasses, terraline, 1420, 2000, 4.4, "Ø 90 mm · flat"))
    add(_p("ClearGreen 55 ml Shot Glass", glasses, terraline, 1680, 4000, 2.0, "Ø 45 mm · 55 ml", discount=10))
    add(_p("ClearGreen 120 ml Cup", glasses, terraline, 1720, 4000, 4.0, "Ø 45 mm · 120 ml", bestseller=True))
    add(_p("Spring 250 ml Cup", glasses, verde, 1980, 1000, 8.75, "Ø 75 mm · 250 ml", featured=True))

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
    samples = [
        (0, 5, "Rock solid for events", "Used these for a 300-cover catered dinner — zero warping, zero leaks. Guests kept asking where the plates were from."),
        (1, 4, "Genuinely premium feel", "Surprisingly sturdy for a disposable. The finish is smooth and the oil barrier actually works."),
        (2, 5, "Our café standard now", "We switched all takeaway to these bowls. Hot ramen for 20 minutes, no sag, no complaints."),
        (3, 4, "Great for delivery", "Lids click on securely. Cold food stays cold and nothing leaks in transit."),
        (4, 5, "Compostable and beautiful", "Love that we can tell customers it's 100% bagasse. Presentation is a big upgrade over plastic."),
    ]
    for i, (offset, rating, title, body) in enumerate(samples):
        product = products[(i * 7 + offset) % len(products)]
        db.add(
            Review(
                product_id=product.id,
                user_id=(demo.id if i % 2 == 0 else admin.id),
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
