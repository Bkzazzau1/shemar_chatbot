from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now() -> datetime:
    return datetime.now(timezone.utc)


class AdminUser(Base):
    __tablename__ = "admin_users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(60), unique=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Faq(Base):
    __tablename__ = "faqs"
    id: Mapped[int] = mapped_column(primary_key=True)
    intent: Mapped[str] = mapped_column(String(80), unique=True)
    keywords: Mapped[list] = mapped_column(JSON)
    answer: Mapped[str] = mapped_column(Text)
    # The matcher breaks keyword ties by list order, so the order is stored.
    position: Mapped[int] = mapped_column(Integer, default=0)


class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(80))
    price_kobo: Mapped[int] = mapped_column(Integer)
    # Average of the customer reviews on show, and how many there are. Kept up to date by
    # routers/reviews.py; never typed in by hand.
    rating: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    review_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # What the shop says about the piece on its page: fabric, fit, care. Plain text.
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # "dress", "handbag" or "heels" for a picture built into the site, or a full image URL.
    image: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    # Photo of the back, shown when the customer turns the piece round.
    image_back: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    # Photos taken in a circle round the piece, in order, for the full spin on its page.
    spin_images: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    # What the customer picks from on the product page, e.g. ["S", "M", "L"]. Empty: nothing to pick.
    sizes: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    colors: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    # How many are left of each size and colour: {"M|Black": 3, "L|Black": 0}. The key is
    # "size|colour" ("|" for a piece with neither). A choice that is not listed is not counted.
    stock: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    # More photos (side views, details), shown side by side with the front and back.
    gallery: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    in_stock: Mapped[bool] = mapped_column(Boolean, default=True)

    @staticmethod
    def stock_key(size: Optional[str], color: Optional[str]) -> str:
        return f"{size or ''}|{color or ''}"
    # Removed products are hidden, not deleted, so old orders still point at them.
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    # A deleted product that past orders still point at is kept, but shown nowhere.
    deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    position: Mapped[int] = mapped_column(Integer, default=0)


class DeliveryZone(Base):
    """An area the shop delivers to and what delivery there costs."""
    __tablename__ = "delivery_zones"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    fee_kobo: Mapped[int] = mapped_column(Integer)
    position: Mapped[int] = mapped_column(Integer, default=0)


class Conversation(Base):
    __tablename__ = "conversations"
    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(String(64), index=True)
    question: Mapped[str] = mapped_column(Text)
    answer: Mapped[str] = mapped_column(Text)
    intent: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, index=True)


class Feedback(Base):
    __tablename__ = "feedback"
    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(ForeignKey("conversations.id"), unique=True)
    rating: Mapped[str] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    conversation: Mapped[Conversation] = relationship()


class Escalation(Base):
    __tablename__ = "escalations"
    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(ForeignKey("conversations.id"), unique=True)
    contact: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="Pending")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    conversation: Mapped[Conversation] = relationship()


class DiscountCode(Base):
    """A code a customer types at checkout to take money off the items (never off delivery)."""
    __tablename__ = "discount_codes"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(30), unique=True)  # Always upper case.
    kind: Mapped[str] = mapped_column(String(10))  # "percent" or "fixed".
    value: Mapped[int] = mapped_column(Integer)    # Percent (1 to 90), or kobo for a fixed amount.
    min_subtotal_kobo: Mapped[int] = mapped_column(Integer, default=0)
    max_uses: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)  # None: no limit.
    used: Mapped[int] = mapped_column(Integer, default=0)  # Orders that used it and were not cancelled.
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Customer(Base):
    """A shopper's account: sign-in, saved details, wishlist and their orders."""
    __tablename__ = "customers"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(200), unique=True)  # Always lower case.
    password_hash: Mapped[str] = mapped_column(String(200))
    name: Mapped[str] = mapped_column(String(120))
    # Saved to fill in the checkout.
    phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    wishlist: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)  # Product ids.
    # A password reset in progress: the emailed code (hashed), when it lapses, wrong guesses so far.
    reset_code_hash: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    reset_expires: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    reset_attempts: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    # Set when the order was placed by a signed-in customer; it then shows in their account.
    customer_id: Mapped[Optional[int]] = mapped_column(ForeignKey("customers.id"), nullable=True, index=True)
    reference: Mapped[str] = mapped_column(String(20), unique=True)
    customer_name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(200))
    phone: Mapped[str] = mapped_column(String(30))
    address: Mapped[str] = mapped_column(Text)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="pending_payment", index=True)
    # Area name and fee are copied so a later change to the zone does not change a past order.
    delivery_zone: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    delivery_fee_kobo: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # The discount code used, and what it took off. Copied, so later changes to the code do not matter.
    discount_code: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    discount_kobo: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # Items, less the discount, plus delivery.
    total_kobo: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, index=True)
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    items: Mapped[list["OrderItem"]] = relationship(cascade="all, delete-orphan")
    payments: Mapped[list["Payment"]] = relationship(cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    # Name and price are copied so a later product edit does not change a past order.
    name: Mapped[str] = mapped_column(String(160))
    unit_price_kobo: Mapped[int] = mapped_column(Integer)
    quantity: Mapped[int] = mapped_column(Integer)
    size: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    color: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)


class Review(Base):
    """What a customer who bought a piece says about it. One per piece per order."""
    __tablename__ = "reviews"
    __table_args__ = (UniqueConstraint("product_id", "order_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    name: Mapped[str] = mapped_column(String(60))  # As the customer wants it shown.
    rating: Mapped[int] = mapped_column(Integer)   # 1 to 5 stars.
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # Taken off the shop by the administrator, but kept.
    hidden: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    product: Mapped["Product"] = relationship()
    order: Mapped["Order"] = relationship()


class Payment(Base):
    """One attempt to pay an order through Paystack."""
    __tablename__ = "payments"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    reference: Mapped[str] = mapped_column(String(40), unique=True)
    amount_kobo: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="initialized")
    channel: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    order: Mapped[Order] = relationship(back_populates="payments")


class Setting(Base):
    """One shop-wide value the owner sets in the console, such as the WhatsApp number."""
    __tablename__ = "settings"
    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[str] = mapped_column(Text, default="")


class Category(Base):
    """A product category the owner manages in the console. Products hold the category's name."""
    __tablename__ = "categories"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
