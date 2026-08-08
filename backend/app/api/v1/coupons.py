"""Coupon validation endpoint (public)."""
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.services import compute_coupon_discount, get_valid_coupon
from app.core.database import get_db
from app.schemas.coupon import CouponApplyIn, CouponApplyOut

router = APIRouter(prefix="/coupons", tags=["coupons"])

Db = Annotated[Session, Depends(get_db)]


@router.post("/validate", response_model=CouponApplyOut)
def validate_coupon(payload: CouponApplyIn, db: Db):
    coupon = get_valid_coupon(db, payload.code, payload.subtotal)
    discount = compute_coupon_discount(coupon, payload.subtotal)
    return CouponApplyOut(code=coupon.code, discount=discount, type=coupon.type)
