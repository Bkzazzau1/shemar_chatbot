"""Customer accounts: register, sign in, saved details, wishlist, own orders, password reset."""
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import mailer, schemas
from ..db import get_db
from ..models import Customer, Order, Product
from ..security import (hash_password, limit, limiter, make_customer_token, require_customer,
                        verify_password)

router = APIRouter(prefix="/account")
RESET_MINUTES = 20
RESET_GUESSES = 5


def signed_in(customer: Customer) -> schemas.CustomerTokenOut:
    return schemas.CustomerTokenOut(token=make_customer_token(customer),
                                    customer=schemas.CustomerOut.model_validate(customer))


def by_email(db: Session, email: str) -> Customer | None:
    return db.scalar(select(Customer).where(Customer.email == email.strip().lower()))


@router.post("/register", response_model=schemas.CustomerTokenOut, status_code=201,
             dependencies=[Depends(limit("register", 10, 3600))])
def register(body: schemas.RegisterIn, db: Session = Depends(get_db)):
    if by_email(db, str(body.email)):
        raise HTTPException(409, "There is already an account with that email. Sign in instead.")
    customer = Customer(email=str(body.email).lower(), name=body.name, password_hash=hash_password(body.password))
    db.add(customer)
    db.commit()
    return signed_in(customer)


@router.post("/login", response_model=schemas.CustomerTokenOut)
def login(body: schemas.CustomerLoginIn, request: Request, db: Session = Depends(get_db)):
    address = request.client.host if request.client else "unknown"
    email = str(body.email).lower()
    # Limited per visitor and per account, so one account cannot be guessed at from many places.
    if not limiter.allow(f"customer-login:{address}", 10, 900) or not limiter.allow(f"customer-login-for:{email}", 10, 900):
        raise HTTPException(429, "Too many sign-in attempts. Try again in 15 minutes.")
    customer = by_email(db, email)
    if not customer or not verify_password(body.password, customer.password_hash):
        raise HTTPException(401, "Wrong email or password.")
    return signed_in(customer)


@router.get("", response_model=schemas.CustomerOut)
def profile(customer: Customer = Depends(require_customer)):
    return customer


@router.put("", response_model=schemas.CustomerOut)
def update_profile(body: schemas.ProfileIn, customer: Customer = Depends(require_customer),
                   db: Session = Depends(get_db)):
    customer.name, customer.phone, customer.address = body.name, body.phone, body.address
    db.commit()
    return customer


@router.post("/password", response_model=schemas.CustomerTokenOut)
def change_password(body: schemas.CustomerPasswordIn, customer: Customer = Depends(require_customer),
                    db: Session = Depends(get_db)):
    if not verify_password(body.current_password, customer.password_hash):
        raise HTTPException(403, "The current password is wrong.")
    customer.password_hash = hash_password(body.new_password)
    db.commit()
    return signed_in(customer)  # Older sign-ins stop working; this device gets a new one.


@router.put("/wishlist", response_model=schemas.CustomerOut)
def save_wishlist(body: schemas.WishlistIn, customer: Customer = Depends(require_customer),
                  db: Session = Depends(get_db)):
    wanted = list(dict.fromkeys(body.product_ids))
    real = set(db.scalars(select(Product.id).where(Product.id.in_(wanted)))) if wanted else set()
    customer.wishlist = [product_id for product_id in wanted if product_id in real]
    db.commit()
    return customer


@router.get("/orders", response_model=list[schemas.OrderOut])
def my_orders(customer: Customer = Depends(require_customer), db: Session = Depends(get_db)):
    """Orders placed while signed in. Orders are never matched by email alone: the email is not proven."""
    return list(db.scalars(select(Order).options(selectinload(Order.items))
                           .where(Order.customer_id == customer.id).order_by(Order.id.desc()).limit(100)))


@router.post("/forgot", dependencies=[Depends(limit("forgot", 5, 3600))])
def forgot_password(body: schemas.ForgotIn, background: BackgroundTasks, db: Session = Depends(get_db)):
    if not mailer.can_send():
        raise HTTPException(503, "Password reset by email is not available yet. Chat with us and we will help.")
    customer = by_email(db, str(body.email))
    if customer:
        code = f"{secrets.randbelow(1_000_000):06d}"
        customer.reset_code_hash = hash_password(code)
        customer.reset_expires = datetime.now(timezone.utc) + timedelta(minutes=RESET_MINUTES)
        customer.reset_attempts = 0
        db.commit()
        background.add_task(mailer.reset_code, customer.email, customer.name, code)
    # The same reply either way, so this cannot be used to find out who has an account.
    return {"ok": True}


@router.post("/reset", response_model=schemas.CustomerTokenOut, dependencies=[Depends(limit("reset", 20, 3600))])
def reset_password(body: schemas.ResetIn, db: Session = Depends(get_db)):
    wrong = HTTPException(400, "That code is wrong or has expired. Ask for a new one.")
    customer = by_email(db, str(body.email))
    if not customer or not customer.reset_code_hash or not customer.reset_expires:
        raise wrong
    expires = customer.reset_expires if customer.reset_expires.tzinfo else customer.reset_expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc) or customer.reset_attempts >= RESET_GUESSES:
        customer.reset_code_hash = None
        db.commit()
        raise wrong
    if not verify_password(body.code, customer.reset_code_hash):
        customer.reset_attempts += 1
        db.commit()
        raise wrong
    customer.password_hash = hash_password(body.new_password)
    customer.reset_code_hash = customer.reset_expires = None
    db.commit()
    return signed_in(customer)
