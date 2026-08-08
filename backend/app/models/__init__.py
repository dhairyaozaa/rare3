"""ORM models package — import all models so metadata is complete."""
from app.models.user import Address, PasswordResetToken, User
from app.models.catalog import Brand, Category, Product, ProductImage
from app.models.inventory import Inventory, InventoryHistory
from app.models.order import Order, OrderItem, Payment
from app.models.marketing import (
    CartItem,
    Coupon,
    Notification,
    Review,
    ReviewImage,
    WishlistItem,
)

__all__ = [
    "Address",
    "Brand",
    "CartItem",
    "Category",
    "Coupon",
    "Inventory",
    "InventoryHistory",
    "Notification",
    "Order",
    "OrderItem",
    "PasswordResetToken",
    "Payment",
    "Product",
    "ProductImage",
    "Review",
    "ReviewImage",
    "User",
    "WishlistItem",
]
