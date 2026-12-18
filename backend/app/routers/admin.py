"""Endpoints for the shop's administrator. Everything except login needs a token."""
import secrets
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from .. import gemini, mailer, paystack, schemas
from ..config import get_settings
from ..db import get_db
from ..models import AdminUser, Category, Conversation, Customer, DeliveryZone, DiscountCode, Escalation, Faq, Feedback, Order, OrderItem, Product, Review, Setting
from .orders import move_stock
from .reviews import refresh_rating
from ..security import hash_password, limiter, make_token, require_admin, verify_password

router = APIRouter(prefix="/admin")
secured = APIRouter(dependencies=[Depends(require_admin)])


@router.post("/login", response_model=schemas.TokenOut)
def login(body: schemas.LoginIn, request: Request, db: Session = Depends(get_db)):
    address = request.client.host if request.client else "unknown"
    if not limiter.allow(f"login:{address}", 8, 900):
        raise HTTPException(429, "Too many sign-in attempts. Try again in 15 minutes.")
    user = db.scalar(select(AdminUser).where(AdminUser.username == body.username.lower()))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Wrong username or password.")
    return schemas.TokenOut(token=make_token(user), username=user.username)


@router.post("/password")
def change_password(body: schemas.PasswordIn, user: AdminUser = Depends(require_admin),
                    db: Session = Depends(get_db)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(403, "The current password is wrong.")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return {"ok": True}


def count(db: Session, model, *where) -> int:
    return db.scalar(select(func.count()).select_from(model).where(*where)) or 0


@secured.get("/summary")
def summary(db: Session = Depends(get_db)):
    return {
        "conversations": count(db, Conversation),
        "faqs": count(db, Faq),
        "feedback": count(db, Feedback),
        "pending_escalations": count(db, Escalation, Escalation.status == "Pending"),
        "products": count(db, Product, Product.active, ~Product.deleted),
        "orders": count(db, Order),
        "reviews": count(db, Review),
        "customers": count(db, Customer),
        "paid_orders": count(db, Order, Order.status != "pending_payment", Order.status != "cancelled"),
        "ai_answers": gemini.enabled(),
        "payments": paystack.enabled(),
        "order_alerts": mailer.enabled(),
    }


# FAQs

def faq_or_404(db: Session, faq_id: int) -> Faq:
    row = db.get(Faq, faq_id)
    if not row:
        raise HTTPException(404, "FAQ not found.")
    return row


def check_intent_free(db: Session, intent: str, own_id: int | None) -> None:
    other = db.scalar(select(Faq).where(Faq.intent == intent))
    if other and other.id != own_id:
        raise HTTPException(409, "Intent already exists.")


@secured.post("/faqs", response_model=schemas.FaqOut, status_code=201)
def create_faq(body: schemas.FaqIn, db: Session = Depends(get_db)):
    check_intent_free(db, body.intent, None)
    last = db.scalar(select(func.max(Faq.position)))
    row = Faq(position=(last if last is not None else -1) + 1, **body.model_dump())
    db.add(row)
    db.commit()
    return row


@secured.put("/faqs/{faq_id}", response_model=schemas.FaqOut)
def update_faq(faq_id: int, body: schemas.FaqIn, db: Session = Depends(get_db)):
    row = faq_or_404(db, faq_id)
    check_intent_free(db, body.intent, row.id)
    row.intent, row.keywords, row.answer = body.intent, body.keywords, body.answer
    db.commit()
    return row


@secured.delete("/faqs/{faq_id}", status_code=204)
def delete_faq(faq_id: int, db: Session = Depends(get_db)):
    db.delete(faq_or_404(db, faq_id))
    db.commit()


# Chat records

def page(limit: int) -> int:
    return max(1, min(limit, 500))


@secured.get("/conversations")
def conversations(limit: int = 200, db: Session = Depends(get_db)):
    rows = db.scalars(select(Conversation).order_by(Conversation.id.desc()).limit(page(limit)))
    return [{"id": r.id, "session_id": r.session_id, "question": r.question, "answer": r.answer,
             "intent": r.intent, "created_at": r.created_at} for r in rows]


@secured.get("/feedback")
def feedback(limit: int = 200, db: Session = Depends(get_db)):
    rows = db.scalars(select(Feedback).options(selectinload(Feedback.conversation))
                      .order_by(Feedback.id.desc()).limit(page(limit)))
    return [{"id": r.id, "conversation_id": r.conversation_id, "question": r.conversation.question,
             "answer": r.conversation.answer, "intent": r.conversation.intent, "rating": r.rating,
             "created_at": r.created_at} for r in rows]


def escalation_out(r: Escalation) -> dict:
    return {"id": r.id, "conversation_id": r.conversation_id, "question": r.conversation.question,
            "answer": r.conversation.answer, "intent": r.conversation.intent, "contact": r.contact,
            "status": r.status, "created_at": r.created_at}


@secured.get("/escalations")
def escalations(limit: int = 200, db: Session = Depends(get_db)):
    rows = db.scalars(select(Escalation).options(selectinload(Escalation.conversation))
                      .order_by(Escalation.id.desc()).limit(page(limit)))
    return [escalation_out(r) for r in rows]


@secured.patch("/escalations/{escalation_id}")
def set_escalation_status(escalation_id: int, body: schemas.EscalationStatusIn, db: Session = Depends(get_db)):
    row = db.get(Escalation, escalation_id)
    if not row:
        raise HTTPException(404, "Support request not found.")
    row.status = body.status
    db.commit()
    return escalation_out(row)


# Products

@secured.get("/products", response_model=list[schemas.AdminProductOut])
def products(db: Session = Depends(get_db)):
    return list(db.scalars(select(Product).where(~Product.deleted)
                           .order_by(Product.active.desc(), Product.position, Product.id)))


@secured.post("/products", response_model=schemas.AdminProductOut, status_code=201)
def create_product(body: schemas.ProductIn, db: Session = Depends(get_db)):
    last = db.scalar(select(func.max(Product.position)))
    row = Product(position=(last if last is not None else -1) + 1, **body.model_dump())
    row.category = listed_category(db, body.category)
    db.add(row)
    db.commit()
    return row


@secured.put("/products/{product_id}", response_model=schemas.AdminProductOut)
def update_product(product_id: int, body: schemas.ProductIn, db: Session = Depends(get_db)):
    row = db.get(Product, product_id)
    if not row or row.deleted:
        raise HTTPException(404, "Product not found.")
    for field, value in body.model_dump().items():
        setattr(row, field, value)
    row.category = listed_category(db, body.category)
    db.commit()
    return row


@secured.delete("/products/{product_id}", status_code=204)
def delete_product(product_id: int, db: Session = Depends(get_db)):
    """Removes a product for good. One that customers have ordered stays in the database,
    hidden everywhere, so those orders keep their record of it."""
    row = db.get(Product, product_id)
    if not row or row.deleted:
        raise HTTPException(404, "Product not found.")
    if count(db, OrderItem, OrderItem.product_id == row.id):
        row.deleted, row.active = True, False
    else:
        for review in db.scalars(select(Review).where(Review.product_id == row.id)):
            db.delete(review)
        db.flush()
        db.delete(row)
    db.commit()


# Product categories

def find_category(db: Session, name: str) -> Category | None:
    return db.scalar(select(Category).where(func.lower(Category.name) == name.lower()))


def listed_category(db: Session, name: str) -> str:
    """The category's name as it is listed, adding it to the list when it is new.
    "bags" for a product becomes the listed "Bags", so one category never has two spellings."""
    name = " ".join(name.split())
    row = find_category(db, name)
    if not row:
        row = Category(name=name)
        db.add(row)
    return row.name


def sync_categories(db: Session) -> None:
    """Lists every category a product already uses. Run at startup, for products older than the list."""
    for name in db.scalars(select(Product.category).where(~Product.deleted).distinct()):
        if name and name.strip():
            listed_category(db, name)
            db.flush()
    db.commit()


def category_out(db: Session, row: Category) -> dict:
    return {"id": row.id, "name": row.name, "products": count(db, Product, Product.category == row.name, ~Product.deleted)}


@secured.get("/categories", response_model=list[schemas.CategoryOut])
def categories(db: Session = Depends(get_db)):
    rows = db.scalars(select(Category).order_by(func.lower(Category.name)))
    return [category_out(db, row) for row in rows]


@secured.post("/categories", response_model=schemas.CategoryOut, status_code=201)
def create_category(body: schemas.CategoryIn, db: Session = Depends(get_db)):
    if find_category(db, body.name):
        raise HTTPException(409, "That category already exists.")
    row = Category(name=body.name)
    db.add(row)
    db.commit()
    return category_out(db, row)


@secured.put("/categories/{category_id}", response_model=schemas.CategoryOut)
def rename_category(category_id: int, body: schemas.CategoryIn, db: Session = Depends(get_db)):
    row = db.get(Category, category_id)
    if not row:
        raise HTTPException(404, "Category not found.")
    other = find_category(db, body.name)
    if other and other.id != row.id:
        raise HTTPException(409, "Another category already has that name.")
    # Every product in the category moves to the new name with it.
    for product in db.scalars(select(Product).where(Product.category == row.name, ~Product.deleted)):
        product.category = body.name
    row.name = body.name
    db.commit()
    return category_out(db, row)


@secured.delete("/categories/{category_id}", status_code=204)
def delete_category(category_id: int, db: Session = Depends(get_db)):
    row = db.get(Category, category_id)
    if not row:
        raise HTTPException(404, "Category not found.")
    used = count(db, Product, Product.category == row.name, ~Product.deleted)
    if used:
        raise HTTPException(409, f"{used} product{'s' if used != 1 else ''} still in this category. "
                                 "Move them to another category first, or rename this one.")
    db.delete(row)
    db.commit()


# Delivery areas and fees

def check_zone_name_free(db: Session, name: str, own_id: int | None) -> None:
    other = db.scalar(select(DeliveryZone).where(func.lower(DeliveryZone.name) == name.lower()))
    if other and other.id != own_id:
        raise HTTPException(409, "That delivery area already exists.")


@secured.post("/delivery-zones", response_model=schemas.DeliveryZoneOut, status_code=201)
def create_delivery_zone(body: schemas.DeliveryZoneIn, db: Session = Depends(get_db)):
    check_zone_name_free(db, body.name, None)
    last = db.scalar(select(func.max(DeliveryZone.position)))
    row = DeliveryZone(position=(last if last is not None else -1) + 1, **body.model_dump())
    db.add(row)
    db.commit()
    return row


@secured.put("/delivery-zones/{zone_id}", response_model=schemas.DeliveryZoneOut)
def update_delivery_zone(zone_id: int, body: schemas.DeliveryZoneIn, db: Session = Depends(get_db)):
    row = db.get(DeliveryZone, zone_id)
    if not row:
        raise HTTPException(404, "Delivery area not found.")
    check_zone_name_free(db, body.name, row.id)
    row.name, row.fee_kobo = body.name, body.fee_kobo
    db.commit()
    return row


@secured.delete("/delivery-zones/{zone_id}", status_code=204)
def delete_delivery_zone(zone_id: int, db: Session = Depends(get_db)):
    row = db.get(DeliveryZone, zone_id)
    if not row:
        raise HTTPException(404, "Delivery area not found.")
    db.delete(row)
    db.commit()


# The WhatsApp number behind the "Order on WhatsApp" button

@secured.put("/whatsapp", response_model=schemas.WhatsAppOut)
def set_whatsapp(body: schemas.WhatsAppIn, db: Session = Depends(get_db)):
    row = db.get(Setting, "whatsapp")
    if row:
        row.value = body.number
    else:
        db.add(Setting(key="whatsapp", value=body.number))
    db.commit()
    return {"whatsapp": body.number}


# Discount codes

def check_code_free(db: Session, code: str, own_id: int | None) -> None:
    other = db.scalar(select(DiscountCode).where(DiscountCode.code == code))
    if other and other.id != own_id:
        raise HTTPException(409, "There is already a discount code with that name.")


@secured.get("/discounts", response_model=list[schemas.DiscountOut])
def discount_codes(db: Session = Depends(get_db)):
    return list(db.scalars(select(DiscountCode).order_by(DiscountCode.id.desc())))


@secured.post("/discounts", response_model=schemas.DiscountOut, status_code=201)
def create_discount(body: schemas.DiscountIn, db: Session = Depends(get_db)):
    check_code_free(db, body.code, None)
    row = DiscountCode(**body.model_dump())
    db.add(row)
    db.commit()
    return row


@secured.put("/discounts/{discount_id}", response_model=schemas.DiscountOut)
def update_discount(discount_id: int, body: schemas.DiscountIn, db: Session = Depends(get_db)):
    row = db.get(DiscountCode, discount_id)
    if not row:
        raise HTTPException(404, "Discount code not found.")
    check_code_free(db, body.code, row.id)
    for field, value in body.model_dump().items():
        setattr(row, field, value)
    db.commit()
    return row


@secured.delete("/discounts/{discount_id}", status_code=204)
def delete_discount(discount_id: int, db: Session = Depends(get_db)):
    """Orders that used the code keep their discount; it is copied onto them."""
    row = db.get(DiscountCode, discount_id)
    if not row:
        raise HTTPException(404, "Discount code not found.")
    db.delete(row)
    db.commit()


# Product photos

MAX_UPLOAD = 8 * 1024 * 1024


def image_extension(start: bytes) -> str | None:
    """The file type, read from the file's first bytes and not from what the browser claims."""
    if start.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if start.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if start[:4] == b"RIFF" and start[8:12] == b"WEBP":
        return ".webp"
    return None


@secured.post("/uploads", status_code=201)
async def upload_photo(request: Request):
    """Takes the image as the request body and returns the address it is served at."""
    too_large = HTTPException(413, "The photo is too large. The limit is 8 MB.")
    if request.headers.get("content-length", "0").isdigit() and int(request.headers.get("content-length", "0")) > MAX_UPLOAD:
        raise too_large
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_UPLOAD:
            raise too_large
    extension = image_extension(bytes(data[:16]))
    if not extension:
        raise HTTPException(415, "Upload a PNG, JPEG or WebP image.")
    settings = get_settings()
    folder = Path(settings.uploads_dir)
    folder.mkdir(parents=True, exist_ok=True)
    name = secrets.token_hex(12) + extension  # Never the uploaded file's own name.
    (folder / name).write_bytes(data)
    return {"url": f"{settings.media_url.rstrip('/')}/{name}"}


# Orders

@secured.get("/orders", response_model=list[schemas.AdminOrderOut])
def orders(limit: int = 200, db: Session = Depends(get_db)):
    return list(db.scalars(select(Order).options(selectinload(Order.items))
                           .order_by(Order.id.desc()).limit(page(limit))))


@secured.patch("/orders/{order_id}", response_model=schemas.AdminOrderOut)
def set_order_status(order_id: int, body: schemas.OrderStatusIn, db: Session = Depends(get_db)):
    row = db.get(Order, order_id)
    if not row:
        raise HTTPException(404, "Order not found.")
    # Cancelling puts the pieces back on sale; undoing a cancellation takes them out again.
    if (row.status == "cancelled") != (body.status == "cancelled"):
        move_stock(db, row, back=body.status == "cancelled")
    row.status = body.status
    # Marking an order paid by hand (a bank transfer, cash) records when, as an online payment does.
    if body.status == "paid" and not row.paid_at:
        row.paid_at = datetime.now(timezone.utc)
    db.commit()
    return row


# Customer accounts

@secured.get("/customers", response_model=list[schemas.AdminCustomerOut])
def customers(limit: int = 200, db: Session = Depends(get_db)):
    placed = dict(db.execute(select(Order.customer_id, func.count(Order.id))
                             .where(Order.customer_id.is_not(None)).group_by(Order.customer_id)).all())
    return [schemas.AdminCustomerOut(id=c.id, name=c.name, email=c.email, phone=c.phone,
                                     created_at=c.created_at, orders=placed.get(c.id, 0))
            for c in db.scalars(select(Customer).order_by(Customer.id.desc()).limit(page(limit)))]


# Customer reviews

def admin_review(review: Review) -> schemas.AdminReviewOut:
    return schemas.AdminReviewOut(
        id=review.id, name=review.name, rating=review.rating, comment=review.comment,
        created_at=review.created_at, product_id=review.product_id, product_name=review.product.name,
        order_reference=review.order.reference, hidden=review.hidden)


@secured.get("/reviews", response_model=list[schemas.AdminReviewOut])
def reviews(limit: int = 200, db: Session = Depends(get_db)):
    rows = db.scalars(select(Review).options(selectinload(Review.product), selectinload(Review.order))
                      .order_by(Review.id.desc()).limit(page(limit)))
    return [admin_review(row) for row in rows]


@secured.patch("/reviews/{review_id}", response_model=schemas.AdminReviewOut)
def set_review_hidden(review_id: int, body: schemas.ReviewHiddenIn, db: Session = Depends(get_db)):
    row = db.get(Review, review_id)
    if not row:
        raise HTTPException(404, "Review not found.")
    row.hidden = body.hidden
    refresh_rating(db, row.product)
    db.commit()
    return admin_review(row)


@secured.delete("/reviews/{review_id}", status_code=204)
def delete_review(review_id: int, db: Session = Depends(get_db)):
    row = db.get(Review, review_id)
    if not row:
        raise HTTPException(404, "Review not found.")
    product = row.product
    db.delete(row)
    refresh_rating(db, product)
    db.commit()


router.include_router(secured)
