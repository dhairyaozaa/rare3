"""Base seed: demo users, coupons and an admin notification.

The catalog (products, categories, brands) is intentionally NOT seeded —
the store starts empty and the admin builds it from the admin panel
(Products → Categories → upload images) at admin@rare3.com / admin123.
"""
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.marketing import Coupon, Notification
from app.models.user import User


# ================================================================== users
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


# ================================================================ coupons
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


# ========================================================== notifications
def seed_notifications(db: Session) -> None:
    admin = db.query(User).filter(User.role == "admin").first()
    if admin and db.query(Notification).filter(Notification.user_id == admin.id).count() == 0:
        db.add(
            Notification(
                user_id=admin.id,
                type="info",
                title="Welcome to the Rare3 dashboard",
                body="Your catalog starts empty — add categories and products, then upload images. Stock, orders and reviews are managed here.",
            )
        )
        db.commit()


# =================================================================== main
def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_users(db)
        seed_coupons(db)
        seed_notifications(db)
        print("Base seed complete | admin@rare3.com / admin123 | demo@rare3.com / customer123")
        print("Catalog starts empty - add products & categories from the admin panel.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
