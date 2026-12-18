import re
from datetime import datetime
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator, model_validator

Text = lambda low, high: Annotated[str, StringConstraints(strip_whitespace=True, min_length=low, max_length=high)]
SessionId = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9-]{8,64}$")]
MAX_SPIN_PHOTOS = 72
MAX_GALLERY_PHOTOS = 8
# A size or colour name. No commas or bars: the admin page lists them separated by commas.
Option = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[^,|\n]{1,40}$")]
Options = Annotated[list[Option], Field(max_length=20)]
ORDER_STATUSES = ("pending_payment", "paid", "processing", "shipped", "delivered", "cancelled")


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class FaqIn(BaseModel):
    intent: Annotated[str, StringConstraints(pattern=r"^[a-z0-9_]{1,80}$")]
    keywords: Annotated[list[Text(1, 80)], Field(min_length=1, max_length=80)]
    answer: Text(1, 4000)


class FaqOut(Out):
    id: int
    intent: str
    keywords: list[str]
    answer: str


class ProductIn(BaseModel):
    name: Text(1, 160)
    category: Text(1, 80)
    price_kobo: int = Field(gt=0, le=10_000_000_00)
    description: Optional[Text(1, 3000)] = None
    image: Optional[Text(1, 500)] = None
    image_back: Optional[Text(1, 500)] = None
    spin_images: Annotated[list[Text(1, 500)], Field(max_length=MAX_SPIN_PHOTOS)] = []
    sizes: Options = []
    colors: Options = []

    @field_validator("sizes", "colors")
    @classmethod
    def no_repeats(cls, value):
        if len({option.lower() for option in value}) != len(value):
            raise ValueError("Each option can be listed only once.")
        return value

    gallery: Annotated[list[Text(1, 500)], Field(max_length=MAX_GALLERY_PHOTOS)] = []
    # Quantity left per "size|colour". Leave a choice out to sell it without counting.
    stock: dict[str, Annotated[int, Field(ge=0, le=100_000)]] = {}
    in_stock: bool = True
    active: bool = True

    @model_validator(mode="after")
    def stock_only_for_what_is_offered(self):
        offered = {f"{size}|{color}" for size in (self.sizes or [""]) for color in (self.colors or [""])}
        self.stock = {key: left for key, left in self.stock.items() if key in offered}
        return self


class ProductOut(Out):
    id: int
    name: str
    category: str
    price_kobo: int
    rating: Optional[float]
    review_count: int
    description: Optional[str]
    image: Optional[str]
    image_back: Optional[str]
    spin_images: list[str]
    sizes: list[str]
    colors: list[str]
    gallery: list[str]
    stock: dict[str, int]
    in_stock: bool

    @field_validator("stock", mode="before")
    @classmethod
    def not_counted_yet(cls, value):
        return value or {}

    @field_validator("spin_images", "sizes", "colors", "gallery", mode="before")
    @classmethod
    def empty_when_not_set(cls, value):
        return value or []


class AdminProductOut(ProductOut):
    active: bool


Code = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9-]{3,30}$")]


class DiscountIn(BaseModel):
    code: Code
    kind: Literal["percent", "fixed"]
    value: int = Field(gt=0, le=10_000_000_00)  # Percent, or kobo.
    min_subtotal_kobo: int = Field(default=0, ge=0, le=10_000_000_00)
    max_uses: Optional[int] = Field(default=None, ge=1, le=1_000_000)
    expires_at: Optional[datetime] = None
    active: bool = True

    @model_validator(mode="after")
    def sensible_percent(self):
        if self.kind == "percent" and self.value > 90:
            raise ValueError("A percentage discount can be 90% at most.")
        return self


class DiscountOut(Out):
    id: int
    code: str
    kind: str
    value: int
    min_subtotal_kobo: int
    max_uses: Optional[int]
    used: int
    expires_at: Optional[datetime]
    active: bool


class DiscountCheckIn(BaseModel):
    code: Code
    subtotal_kobo: int = Field(ge=0, le=100_000_000_00)


class DiscountCheckOut(BaseModel):
    """Enough for the checkout to show the saving as the cart changes. The order recomputes it."""
    code: str
    kind: str
    value: int
    min_subtotal_kobo: int
    discount_kobo: int


class DeliveryZoneIn(BaseModel):
    name: Text(1, 80)
    fee_kobo: int = Field(ge=0, le=10_000_000_00)


class DeliveryZoneOut(Out):
    id: int
    name: str
    fee_kobo: int


class ChatTurn(BaseModel):
    sender: Literal["user", "bot"]
    text: Text(1, 4000)


class ChatIn(BaseModel):
    session_id: SessionId
    question: Text(1, 1000)
    # The site matches the question against the FAQs itself and sends what it found.
    # The server uses it as the answer when AI answers are off or fail.
    prepared_answer: Text(1, 4000)
    prepared_intent: Text(1, 80)
    history: list[ChatTurn] = Field(default_factory=list, max_length=12)


class ChatOut(BaseModel):
    id: int
    answer: str
    intent: str


class FeedbackIn(BaseModel):
    conversation_id: int
    session_id: SessionId
    rating: Literal["Helpful", "Not helpful"]


class EscalationIn(BaseModel):
    conversation_id: int
    session_id: SessionId
    contact: Optional[Text(3, 160)] = None


class EscalationStatusIn(BaseModel):
    status: Literal["Pending", "In review", "Resolved"]


class OrderItemIn(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=20)
    size: Optional[Option] = None
    color: Optional[Option] = None


class OrderIn(BaseModel):
    customer_name: Text(2, 120)
    email: EmailStr
    phone: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[0-9 ()-]{7,30}$")]
    address: Text(5, 500)
    note: Optional[Text(1, 500)] = None
    # Required once the shop has set up delivery areas.
    delivery_zone_id: Optional[int] = None
    discount_code: Optional[Code] = None
    items: Annotated[list[OrderItemIn], Field(min_length=1, max_length=30)]


class OrderItemOut(Out):
    product_id: int
    name: str
    unit_price_kobo: int
    quantity: int
    size: Optional[str]
    color: Optional[str]


class OrderOut(Out):
    reference: str
    status: str
    delivery_zone: Optional[str]
    delivery_fee_kobo: int
    discount_code: Optional[str]
    discount_kobo: int
    total_kobo: int
    created_at: datetime
    paid_at: Optional[datetime]
    items: list[OrderItemOut]


class AdminOrderOut(OrderOut):
    id: int
    customer_name: str
    email: str
    phone: str
    address: str
    note: Optional[str]


class ReviewIn(BaseModel):
    # The order the piece was bought on, and the email used for it: proof of purchase.
    reference: Text(4, 20)
    email: EmailStr
    name: Text(1, 60)
    rating: int = Field(ge=1, le=5)
    comment: Optional[Text(1, 1500)] = None


class ReviewOut(Out):
    id: int
    name: str
    rating: int
    comment: Optional[str]
    created_at: datetime


class AdminReviewOut(ReviewOut):
    product_id: int
    product_name: str
    order_reference: str
    hidden: bool


class ReviewHiddenIn(BaseModel):
    hidden: bool


class OrderStatusIn(BaseModel):
    status: Literal[ORDER_STATUSES]


class PayIn(BaseModel):
    email: EmailStr


class PayOut(BaseModel):
    payment_reference: str
    authorization_url: str


class PaymentStatusOut(BaseModel):
    order_reference: str
    order_status: str
    payment_status: str


# Customer accounts

Password = Annotated[str, StringConstraints(min_length=8, max_length=200)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[0-9 ()-]{7,30}$")]


class RegisterIn(BaseModel):
    name: Text(2, 120)
    email: EmailStr
    password: Password


class CustomerLoginIn(BaseModel):
    email: EmailStr
    password: Annotated[str, StringConstraints(min_length=1, max_length=200)]


class ProfileIn(BaseModel):
    name: Text(2, 120)
    phone: Optional[Phone] = None
    address: Optional[Text(5, 500)] = None


class CustomerPasswordIn(BaseModel):
    current_password: Annotated[str, StringConstraints(min_length=1, max_length=200)]
    new_password: Password


class WishlistIn(BaseModel):
    product_ids: Annotated[list[int], Field(max_length=200)]


class ForgotIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    email: EmailStr
    code: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[0-9]{6}$")]
    new_password: Password


class CustomerOut(Out):
    name: str
    email: str
    phone: Optional[str]
    address: Optional[str]
    wishlist: list[int]

    @field_validator("wishlist", mode="before")
    @classmethod
    def nothing_saved_yet(cls, value):
        return value or []


class CustomerTokenOut(BaseModel):
    token: str
    customer: CustomerOut


class AdminCustomerOut(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str]
    created_at: datetime
    orders: int


class LoginIn(BaseModel):
    username: Text(1, 60)
    password: Annotated[str, StringConstraints(min_length=1, max_length=200)]


class PasswordIn(BaseModel):
    current_password: Annotated[str, StringConstraints(min_length=1, max_length=200)]
    new_password: Annotated[str, StringConstraints(min_length=10, max_length=200)]


class TokenOut(BaseModel):
    token: str
    username: str


class WhatsAppIn(BaseModel):
    """The shop's WhatsApp number, stored as digits with the country code. Blank turns the button off."""
    number: str = Field(max_length=40)

    @field_validator("number")
    @classmethod
    def clean_number(cls, value: str) -> str:
        text = value.strip()
        if not text:
            return ""
        if re.search(r"[^0-9+() \-.]", text):
            raise ValueError("Enter the phone number only, for example +234 801 234 5678.")
        digits = re.sub(r"[^0-9]", "", text)
        if len(digits) == 11 and digits.startswith("0"):  # A Nigerian number written the local way.
            digits = "234" + digits[1:]
        if not 10 <= len(digits) <= 15 or digits.startswith("0"):
            raise ValueError("Enter the full number with its country code, for example +234 801 234 5678.")
        return digits


class WhatsAppOut(BaseModel):
    whatsapp: str


class CategoryIn(BaseModel):
    name: Text(1, 80)

    @field_validator("name")
    @classmethod
    def one_space_between_words(cls, value: str) -> str:
        return re.sub(r"\s+", " ", value)


class CategoryOut(Out):
    id: int
    name: str
    products: int = 0
