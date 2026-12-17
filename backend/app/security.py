import hashlib
import hmac
import os
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .models import AdminUser, Customer


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt, digest = stored.split("$")
        candidate = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1, dklen=32)
        return hmac.compare_digest(candidate, bytes.fromhex(digest))
    except ValueError:
        return False


def make_token(user: AdminUser) -> str:
    settings = get_settings()
    expires = datetime.now(timezone.utc) + timedelta(hours=settings.token_hours)
    return jwt.encode({"sub": str(user.id), "kind": "admin", "exp": expires}, settings.jwt_secret, algorithm="HS256")


def password_stamp(customer: Customer) -> str:
    """Changes whenever the password does, so a new password signs every other device out."""
    return hashlib.sha256(customer.password_hash.encode()).hexdigest()[:16]


def make_customer_token(customer: Customer) -> str:
    settings = get_settings()
    expires = datetime.now(timezone.utc) + timedelta(days=settings.customer_token_days)
    return jwt.encode({"sub": str(customer.id), "kind": "customer", "stamp": password_stamp(customer), "exp": expires},
                      settings.jwt_secret, algorithm="HS256")


_bearer = HTTPBearer(auto_error=False)


def require_admin(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    db: Session = Depends(get_db),
) -> AdminUser:
    denied = HTTPException(401, "Sign in to continue.")
    if not credentials:
        raise denied
    try:
        payload = jwt.decode(credentials.credentials, get_settings().jwt_secret, algorithms=["HS256"])
        # A customer's token must never open the console. (Tokens from before customers existed have no kind.)
        if payload.get("kind", "admin") != "admin":
            raise denied
        user = db.get(AdminUser, int(payload["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        raise denied
    if not user:
        raise denied
    return user


def current_customer(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    db: Session = Depends(get_db),
) -> Customer | None:
    """The signed-in customer, or None when the request carries no valid customer token."""
    if not credentials:
        return None
    try:
        payload = jwt.decode(credentials.credentials, get_settings().jwt_secret, algorithms=["HS256"])
        if payload.get("kind") != "customer":
            return None
        customer = db.get(Customer, int(payload["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
    if not customer or payload.get("stamp") != password_stamp(customer):
        return None
    return customer


def require_customer(customer: Customer | None = Depends(current_customer)) -> Customer:
    if not customer:
        raise HTTPException(401, "Sign in to continue.")
    return customer


class RateLimiter:
    """Counts requests per key in this process. The service runs one worker."""

    def __init__(self):
        self.hits: dict[str, deque] = defaultdict(deque)

    def allow(self, key: str, limit: int, seconds: int) -> bool:
        current = time.monotonic()
        hits = self.hits[key]
        while hits and hits[0] <= current - seconds:
            hits.popleft()
        if len(hits) >= limit:
            return False
        hits.append(current)
        if len(self.hits) > 20000:
            self.hits.clear()
        return True


limiter = RateLimiter()


def limit(name: str, count: int, seconds: int):
    def check(request: Request):
        address = request.client.host if request.client else "unknown"
        if not limiter.allow(f"{name}:{address}", count, seconds):
            raise HTTPException(429, "Too many requests. Please try again shortly.")
    return check
