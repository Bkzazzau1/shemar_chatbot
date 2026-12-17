"""Discount codes: checking one at checkout, and working out what it takes off."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import schemas
from ..db import get_db
from ..models import DiscountCode
from ..security import limit

router = APIRouter()


def naira(kobo: int) -> str:
    return f"₦{kobo // 100:,}"


def usable_code(db: Session, code: str, subtotal_kobo: int, lock: bool = False) -> tuple[DiscountCode, int]:
    """The code and what it takes off this subtotal, or a 422 that says why it cannot be used."""
    query = select(DiscountCode).where(DiscountCode.code == code.strip().upper())
    row = db.scalar(query.with_for_update() if lock else query)
    # Unknown, switched off and expired all read the same, so codes cannot be fished for.
    unknown = HTTPException(422, "That discount code is not valid.")
    if not row or not row.active:
        raise unknown
    if row.expires_at:
        expires = row.expires_at if row.expires_at.tzinfo else row.expires_at.replace(tzinfo=timezone.utc)
        if expires < datetime.now(timezone.utc):
            raise unknown
    if row.max_uses is not None and row.used >= row.max_uses:
        raise HTTPException(422, "That discount code has been used up.")
    if subtotal_kobo < row.min_subtotal_kobo:
        raise HTTPException(422, f"That code is for orders of {naira(row.min_subtotal_kobo)} or more before delivery.")
    if row.kind == "percent":
        discount = subtotal_kobo * row.value // 100
    else:
        if row.value >= subtotal_kobo:  # An order is never free: there must be something left to pay.
            raise HTTPException(422, f"That code is for orders above {naira(row.value)} before delivery.")
        discount = row.value
    return row, discount


@router.post("/discounts/check", response_model=schemas.DiscountCheckOut,
             dependencies=[Depends(limit("discount", 20, 600))])
def check_discount(body: schemas.DiscountCheckIn, db: Session = Depends(get_db)):
    row, discount = usable_code(db, body.code, body.subtotal_kobo)
    return schemas.DiscountCheckOut(code=row.code, kind=row.kind, value=row.value,
                                    min_subtotal_kobo=row.min_subtotal_kobo, discount_kobo=discount)
