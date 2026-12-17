"""Emails the shop when an order is placed or paid. Off until the SMTP settings are filled in."""
import logging
import smtplib
import ssl
from email.message import EmailMessage

from .config import get_settings

log = logging.getLogger("shemar")


def enabled() -> bool:
    settings = get_settings()
    return bool(settings.smtp_host and settings.alert_recipients)


def can_send() -> bool:
    """Whether the shop has a mailbox to send from (needed for password reset codes)."""
    return bool(get_settings().smtp_host)


def send(subject: str, body: str, reply_to: str | None = None, to: str | None = None) -> None:
    """Sends to the shop's alert addresses, or to one customer when `to` is given."""
    settings = get_settings()
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.smtp_from or settings.smtp_username
    message["To"] = to or ", ".join(settings.alert_recipients)
    if reply_to:
        message["Reply-To"] = reply_to
    message.set_content(body)
    context = ssl.create_default_context()
    if settings.smtp_port == 465:
        server = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=20, context=context)
    else:
        server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20)
    with server:
        if settings.smtp_port != 465:
            server.starttls(context=context)
        if settings.smtp_username:
            server.login(settings.smtp_username, settings.smtp_password)
        server.send_message(message)


def reset_code(to: str, name: str, code: str) -> None:
    """Runs in the background; a mail problem is logged, not shown to the customer."""
    try:
        send("Your Shemar Collections password reset code",
             f"Hello {name},\n\nYour password reset code is: {code}\n\n"
             "It works for 20 minutes. If you did not ask for it, ignore this email; your password is unchanged.\n\n"
             "Shemar Collections", to=to)
    except Exception as error:
        log.warning("Could not send a password reset code: %s", error)


def naira(kobo: int) -> str:
    return f"₦{kobo // 100:,}"


def order_alert(order: dict, paid: bool = False) -> None:
    """Runs after the reply to the customer has been sent, so a mail problem never fails an order."""
    if not enabled():
        return
    items = "\n".join(
        f"  {item['quantity']} x {item['name']}{item['options']} ({naira(item['unit_price_kobo'])} each)" for item in order["items"]
    )
    body = "\n".join([
        f"Payment received for order {order['reference']}." if paid else f"New order {order['reference']}.",
        "",
        f"Total: {naira(order['total_kobo'])}" + (" (paid online)" if paid else " (not paid yet)"),
        (f"Delivery: {order['delivery_zone']}, {naira(order['delivery_fee_kobo'])} (included in the total)"
         if order["delivery_zone"] else "Delivery: not included in the total"),
        *([f"Discount: code {order['discount_code']}, {naira(order['discount_kobo'])} off (already taken off the total)"]
          if order.get("discount_code") else []),
        "",
        "Items:",
        items,
        "",
        f"Customer: {order['customer_name']}",
        f"Phone: {order['phone']}",
        f"Email: {order['email']}",
        f"Address: {order['address']}",
        f"Note: {order['note'] or 'none'}",
        "",
        "Manage orders: https://console.shemar.store/",
    ])
    subject = f"{'Payment received' if paid else 'New order'}: {order['reference']} ({naira(order['total_kobo'])})"
    try:
        send(subject, body, reply_to=order["email"])
    except Exception as error:
        log.error("Order alert for %s was not sent: %s", order["reference"], error)


def order_details(order) -> dict:
    """Plain copy of an order, taken before the database session closes."""
    return {
        "reference": order.reference, "total_kobo": order.total_kobo,
        "delivery_zone": order.delivery_zone, "delivery_fee_kobo": order.delivery_fee_kobo,
        "discount_code": order.discount_code, "discount_kobo": order.discount_kobo, "customer_name": order.customer_name,
        "phone": order.phone, "email": order.email, "address": order.address, "note": order.note,
        "items": [{"name": i.name, "quantity": i.quantity, "unit_price_kobo": i.unit_price_kobo,
                   # " - Size M, Black" after the name when the customer picked any.
                   "options": " - " + ", ".join(filter(None, [i.size and f"Size {i.size}", i.color])) if i.size or i.color else ""}
                  for i in order.items],
    }
