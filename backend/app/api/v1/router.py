"""Aggregates all v1 routers."""
from fastapi import APIRouter

from app.api.v1 import admin, auth, cart, catalog, coupons, orders, payments, reviews, uploads, users, wishlist

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(catalog.router)
api_router.include_router(cart.router)
api_router.include_router(wishlist.router)
api_router.include_router(orders.router)
api_router.include_router(coupons.router)
api_router.include_router(reviews.router)
api_router.include_router(payments.router)
api_router.include_router(uploads.router)
api_router.include_router(admin.router)
