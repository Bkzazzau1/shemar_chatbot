"""Orders and Paystack payments."""
import json
import logging
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import mailer, paystack, schemas
from ..db import get_db
from ..models import DeliveryZone, Order, OrderItem, Payment, Product
from ..models import Customer, DiscountCode
from .discounts import usable_code
from ..security import current_customer, limit

router = APIRouter()
log = logging.getLogger("shemar")
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # No 0/O or 1/I, so a reference reads clearly.


def customer_order(db: Session, reference: str, email: str) -> Order:
    order = db.scalar(select(Order).where(Order.reference == reference.upper()))
    # A wrong email gets the same reply as a wrong reference.
    if not order or order.email.lower() != email.strip().lower():
        raise HTTPException(404, "No order matches that reference and email.")
    return order


def chosen_option(product_name: str, kind: str, offered: list | None, chosen: str | None) -> str | None:
    """The size or colour as the shop spells it. A product that offers none takes none."""
    if not offered:
        return None
    for option in offered:
        if chosen and option.lower() == chosen.lower():
            return option
    raise HTTPException(422, f"Choose a {kind} for {product_name}.")


def move_stock(db: Session, order: Order, back: bool) -> None:
    """Returns an order's pieces to stock (it was cancelled) or takes them out again.
    The use of its discount code is given back or counted again in the same way."""
    code = order.discount_code and db.scalar(select(DiscountCode).where(DiscountCode.code == order.discount_code))
    if code:
        code.used = max(0, code.used + (-1 if back else 1))
    for item in order.items:
        product = db.get(Product, item.product_id)
        key = Product.stock_key(item.size, item.color)
        if product and key in (product.stock or {}):
            change = item.quantity if back else -item.quantity
            product.stock = {**product.stock, key: max(0, product.stock[key] + change)}


@router.post("/orders", response_model=schemas.OrderOut, status_code=201,
             dependencies=[Depends(limit("order", 10, 3600))])
def create_order(body: schemas.OrderIn, background: BackgroundTasks, db: Session = Depends(get_db),
                 customer: Customer | None = Depends(current_customer)):
    # Locked until the order is saved, so two customers cannot both buy the last one.
    products = {p.id: p for p in db.scalars(
        select(Product).where(Product.id.in_({item.product_id for item in body.items})).with_for_update())}
    # One line per product, size and colour; the same choice sent twice is added up.
    quantities: dict[tuple, int] = {}
    for item in body.items:
        product = products.get(item.product_id)
        if not product or not product.active:
            raise HTTPException(422, "One of the items is no longer sold.")
        if not product.in_stock:
            raise HTTPException(422, f"{product.name} is out of stock.")
        line = (product.id, chosen_option(product.name, "size", product.sizes, item.size),
                chosen_option(product.name, "colour", product.colors, item.color))
        quantities[line] = quantities.get(line, 0) + item.quantity
    items = []
    for (product_id, size, color), quantity in quantities.items():
        product = products[product_id]
        if sum(q for line, q in quantities.items() if line[0] == product_id) > 20:
            raise HTTPException(422, f"At most 20 of {product.name} per order.")
        key = Product.stock_key(size, color)
        left = (product.stock or {}).get(key)
        if left is not None:
            which = product.name + (f" ({', '.join(filter(None, [size and f'size {size}', color]))})" if size or color else "")
            if left == 0:
                raise HTTPException(422, f"{which} is sold out.")
            if quantity > left:
                raise HTTPException(422, f"Only {left} of {which} left.")
            product.stock = {**product.stock, key: left - quantity}  # A new dict, so the change is saved.
        # Prices always come from the database, never from the browser.
        items.append(OrderItem(product_id=product.id, name=product.name, size=size, color=color,
                               unit_price_kobo=product.price_kobo, quantity=quantity))
    zone = None
    if db.scalar(select(DeliveryZone.id).limit(1)) is not None:
        zone = db.get(DeliveryZone, body.delivery_zone_id) if body.delivery_zone_id is not None else None
        if not zone:
            raise HTTPException(422, "Choose your delivery area.")
    fee = zone.fee_kobo if zone else 0
    subtotal = sum(item.unit_price_kobo * item.quantity for item in items)
    code, discount = None, 0
    if body.discount_code:
        # Locked while it is counted, so a code with one use left cannot be used twice at once.
        code, discount = usable_code(db, body.discount_code, subtotal, lock=True)
        code.used += 1
    order = Order(
        reference="SHM-" + "".join(secrets.choice(ALPHABET) for _ in range(8)),
        customer_id=customer.id if customer else None,
        customer_name=body.customer_name, email=str(body.email), phone=body.phone,
        address=body.address, note=body.note, items=items,
        delivery_zone=zone.name if zone else None, delivery_fee_kobo=fee,
        discount_code=code.code if code else None, discount_kobo=discount,
        total_kobo=subtotal - discount + fee,
    )
    db.add(order)
    db.commit()
    background.add_task(mailer.order_alert, mailer.order_details(order))
    return order


@router.get("/orders/{reference}", response_model=schemas.OrderOut,
            dependencies=[Depends(limit("order-lookup", 20, 600))])
def get_order(reference: str, email: str, db: Session = Depends(get_db)):
    return customer_order(db, reference, email)


@router.post("/orders/{reference}/pay", response_model=schemas.PayOut,
             dependencies=[Depends(limit("pay", 10, 600))])
def pay_order(reference: str, body: schemas.PayIn, db: Session = Depends(get_db)):
    if not paystack.enabled():
        raise HTTPException(503, "Online payment is not available yet.")
    order = customer_order(db, reference, str(body.email))
    if order.status != "pending_payment":
        raise HTTPException(409, "This order is not awaiting payment.")
    # Paystack accepts each reference once, so every attempt gets its own.
    payment = Payment(order=order, amount_kobo=order.total_kobo,
                      reference=f"{order.reference}-{len(order.payments) + 1}")
    db.add(payment)
    db.commit()
    try:
        url = paystack.initialize(order.email, payment.amount_kobo, payment.reference, order.reference)
    except Exception as error:
        log.warning("Paystack initialize failed for %s: %s", payment.reference, error)
        payment.status = "failed"
        db.commit()
        raise HTTPException(502, "The payment provider could not start the payment. Please try again.")
    return schemas.PayOut(payment_reference=payment.reference, authorization_url=url)


def record_charge(db: Session, data: dict, background: BackgroundTasks) -> Payment | None:
    """Applies what Paystack says about one transaction. Safe to call more than once."""
    payment = db.scalar(select(Payment).where(Payment.reference == data.get("reference")))
    if not payment or payment.status == "success":
        return payment
    if data.get("status") == "success":
        if data.get("amount") != payment.amount_kobo or data.get("currency") != "NGN":
            log.error("Paystack amount mismatch for %s: %s %s", payment.reference,
                      data.get("amount"), data.get("currency"))
            return payment
        payment.status = "success"
        payment.channel = data.get("channel")
        payment.paid_at = datetime.now(timezone.utc)
        if payment.order.status == "pending_payment":
            payment.order.status = "paid"
            payment.order.paid_at = payment.paid_at
            background.add_task(mailer.order_alert, mailer.order_details(payment.order), True)
    elif data.get("status") in ("failed", "abandoned", "reversed"):
        payment.status = "failed"
    db.commit()
    return payment


@router.post("/payments/paystack/webhook")
async def paystack_webhook(request: Request, background: BackgroundTasks, db: Session = Depends(get_db)):
    body = await request.body()
    if not paystack.enabled() or not paystack.valid_signature(body, request.headers.get("x-paystack-signature", "")):
        raise HTTPException(401, "Invalid signature.")
    event = json.loads(body)
    if event.get("event") == "charge.success":
        record_charge(db, event.get("data") or {}, background)
    return {"ok": True}


@router.get("/payments/verify/{payment_reference}", response_model=schemas.PaymentStatusOut,
            dependencies=[Depends(limit("verify", 20, 600))])
def verify_payment(payment_reference: str, background: BackgroundTasks, db: Session = Depends(get_db)):
    """Called by the site when Paystack sends the customer back, in case the webhook is slow."""
    payment = db.scalar(select(Payment).where(Payment.reference == payment_reference))
    if not payment:
        raise HTTPException(404, "Payment not found.")
    if payment.status != "success" and paystack.enabled():
        try:
            record_charge(db, paystack.verify(payment.reference), background)
        except Exception as error:
            log.warning("Paystack verify failed for %s: %s", payment.reference, error)
    return schemas.PaymentStatusOut(order_reference=payment.order.reference,
                                    order_status=payment.order.status, payment_status=payment.status)
