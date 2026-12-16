import os

os.environ["SHEMAR_DATABASE_URL"] = "sqlite:///:memory:"
os.environ["SHEMAR_JWT_SECRET"] = "test-secret-" + "x" * 32
os.environ["SHEMAR_GEMINI_API_KEY"] = ""
os.environ["SHEMAR_PAYSTACK_SECRET_KEY"] = ""
os.environ["SHEMAR_SMTP_HOST"] = ""
os.environ["SHEMAR_MEDIA_URL"] = "https://api.example.com/media"
os.environ["SHEMAR_ORDER_ALERT_TO"] = ""
os.environ["SHEMAR_CORS_ORIGINS"] = "https://shemar.store"

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.db import Base, SessionLocal, engine
from app.main import app
from app.models import AdminUser
from app.security import hash_password, limiter


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    limiter.hits.clear()
    settings = get_settings()
    settings.gemini_api_key = ""
    settings.paystack_secret_key = ""
    settings.smtp_host = ""
    settings.order_alert_to = ""
    with TestClient(app) as test_client:  # Startup creates and seeds the tables.
        with SessionLocal() as db:
            db.add(AdminUser(username="owner", password_hash=hash_password("correct-horse-1")))
            db.commit()
        yield test_client


@pytest.fixture
def admin(client):
    token = client.post("/admin/login", json={"username": "owner", "password": "correct-horse-1"}).json()["token"]
    return {"Authorization": f"Bearer {token}"}
