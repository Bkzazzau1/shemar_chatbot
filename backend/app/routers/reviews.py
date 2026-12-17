"""Customer reviews of products. Only someone who bought the piece can review it."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import schemas
from ..db import get_db
from ..models import Product, Review
from ..security import limit
from .orders import customer_order

router = APIRouter()
# An order counts as a purchase once it is paid for (or further along).
BOUGHT = ("paid", "processing", "shipped", "delivered")


def refresh_rating(db: Session, product: Product) -> None:
    """Sets the product's average and count from the reviews on show. The caller commits."""
    db.flush()
    average, count = db.execute(
        select(func.avg(Review.rating), func.count(Review.id))
        .where(Review.product_id == product.id, Review.hidden.is_(False))).one()
    product.rating = round(float(average), 1) if count else None
    product.review_count = count


@router.get("/products/{product_id}/reviews", response_model=list[schemas.ReviewOut])
def list_reviews(product_id: int, db: Session = Depends(get_db)):
    return list(db.scalars(select(Review).where(Review.product_id == product_id, Review.hidden.is_(False))
                           .order_by(Review.id.desc()).limit(200)))


@router.post("/products/{product_id}/reviews", response_model=schemas.ReviewOut, status_code=201,
             dependencies=[Depends(limit("review", 10, 3600))])
def add_review(product_id: int, body: schemas.ReviewIn, db: Session = Depends(get_db)):
    product = db.get(Product, product_id)
    if not product or not product.active:
        raise HTTPException(404, "This piece is no longer in the collection.")
    order = customer_order(db, body.reference, str(body.email))
    if not any(item.product_id == product_id for item in order.items):
        raise HTTPException(422, "That order does not include this piece.")
    if order.status not in BOUGHT:
        raise HTTPException(422, "You can review this piece once your order has been paid for.")
    review = db.scalar(select(Review).where(Review.product_id == product_id, Review.order_id == order.id))
    if review and review.hidden:
        raise HTTPException(409, "Your review of this piece was removed by the shop.")
    if not review:  # Sending again for the same order rewrites the review instead of adding another.
        review = Review(product_id=product_id, order_id=order.id)
        db.add(review)
    review.name, review.rating, review.comment = body.name, body.rating, body.comment
    refresh_rating(db, product)
    db.commit()
    return review
