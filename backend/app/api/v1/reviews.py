"""Product reviews — customers write, admins moderate."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.api.deps import build_page, get_current_user
from app.core.database import get_db
from app.models.catalog import Product
from app.models.marketing import Review, ReviewImage
from app.models.user import User
from app.schemas.common import Message
from app.schemas.review import ReviewIn, ReviewOut

router = APIRouter(prefix="/reviews", tags=["reviews"])

Db = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


def _serialize(review: Review) -> dict:
    return {
        "id": review.id,
        "product_id": review.product_id,
        "user_id": review.user_id,
        "user_name": review.user.full_name,
        "rating": review.rating,
        "title": review.title,
        "body": review.body,
        "is_approved": review.is_approved,
        "created_at": review.created_at.isoformat(),
        "images": [img.url for img in review.images],
    }


def _recompute_rating(db: Db, product: Product) -> None:
    rows = db.query(Review.rating).filter(Review.product_id == product.id, Review.is_approved.is_(True)).all()
    if rows:
        product.avg_rating = round(sum(r[0] for r in rows) / len(rows), 2)
        product.rating_count = len(rows)
    else:
        product.avg_rating = 0
        product.rating_count = 0
    db.commit()


@router.get("/product/{product_id}")
def product_reviews(db: Db, product_id: int, page: int = 1, page_size: int = 5):
    q = db.query(Review).filter(Review.product_id == product_id).options(selectinload(Review.user), selectinload(Review.images))
    total = q.count()
    rows = q.order_by(Review.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return build_page([_serialize(r) for r in rows], total, page, page_size)


@router.post("/product/{product_id}", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def create_review(product_id: int, payload: ReviewIn, user: CurrentUser, db: Db):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    existing = db.query(Review).filter(Review.product_id == product_id, Review.user_id == user.id).first()
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "You already reviewed this product")
    review = Review(product_id=product_id, user_id=user.id, rating=payload.rating, title=payload.title, body=payload.body)
    for url in payload.images:
        review.images.append(ReviewImage(url=url))
    db.add(review)
    db.commit()
    db.refresh(review)
    _recompute_rating(db, product)
    return _serialize(review)


@router.delete("/{review_id}", response_model=Message)
def delete_own_review(review_id: int, user: CurrentUser, db: Db):
    review = db.get(Review, review_id)
    if not review or review.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Review not found")
    product_id = review.product_id
    db.delete(review)
    db.commit()
    _recompute_rating(db, db.get(Product, product_id))
    return Message(message="Review deleted")
