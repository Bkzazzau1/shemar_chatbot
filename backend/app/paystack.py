"""Paystack calls: start a payment, check a payment, and check a webhook's signature."""
import hashlib
import hmac

import httpx

from .config import get_settings

API = "https://api.paystack.co"


def enabled() -> bool:
    return bool(get_settings().paystack_secret_key)


def _headers() -> dict:
    return {"Authorization": f"Bearer {get_settings().paystack_secret_key}"}


def initialize(email: str, amount_kobo: int, reference: str, order_reference: str) -> str:
    """Returns the Paystack page the customer pays on."""
    response = httpx.post(
        f"{API}/transaction/initialize",
        headers=_headers(),
        json={
            "email": email,
            "amount": amount_kobo,
            "currency": "NGN",
            "reference": reference,
            "callback_url": get_settings().paystack_callback_url,
            "metadata": {"order_reference": order_reference},
        },
        timeout=20,
    )
    response.raise_for_status()
    return response.json()["data"]["authorization_url"]


def verify(reference: str) -> dict:
    response = httpx.get(f"{API}/transaction/verify/{reference}", headers=_headers(), timeout=20)
    response.raise_for_status()
    return response.json()["data"]


def valid_signature(body: bytes, signature: str) -> bool:
    expected = hmac.new(get_settings().paystack_secret_key.encode(), body, hashlib.sha512).hexdigest()
    return hmac.compare_digest(expected, signature or "")
