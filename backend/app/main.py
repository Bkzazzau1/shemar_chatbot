import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, select, text

from .config import get_settings
from .db import Base, SessionLocal, engine
from .models import Product
from .routers import account, admin, discounts, orders, reviews, shop
from .seed import seed

logging.basicConfig(level=logging.INFO)
settings = get_settings()


# Columns added to tables that already exist on the server. create_all only makes new tables.
ADDED_COLUMNS = {
    "products": {"image_back": "VARCHAR(500)", "spin_images": "JSON", "sizes": "JSON", "colors": "JSON",
                 "stock": "JSON", "gallery": "JSON", "description": "TEXT",
                 "review_count": "INTEGER NOT NULL DEFAULT 0",
                 "deleted": "BOOLEAN NOT NULL DEFAULT FALSE"},
    "order_items": {"size": "VARCHAR(40)", "color": "VARCHAR(40)"},
    "orders": {
        "customer_id": "INTEGER REFERENCES customers(id)",
        "discount_code": "VARCHAR(30)",
        "discount_kobo": "INTEGER NOT NULL DEFAULT 0",
        "delivery_zone": "VARCHAR(80)",
        "delivery_fee_kobo": "INTEGER NOT NULL DEFAULT 0",
    },
}


def add_missing_columns() -> None:
    inspector = inspect(engine)
    with engine.begin() as connection:
        for table, columns in ADDED_COLUMNS.items():
            existing = {column["name"] for column in inspector.get_columns(table)}
            for name, definition in columns.items():
                if name not in existing:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {definition}"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    add_missing_columns()
    with SessionLocal() as db:
        seed(db)
        # Ratings shown in the shop come only from customer reviews.
        for product in db.scalars(select(Product)):
            reviews.refresh_rating(db, product)
        db.commit()
        # Categories that products already use are listed for the console's Categories page.
        admin.sync_categories(db)
    yield


app = FastAPI(
    title="Shemar Collections API",
    lifespan=lifespan,
    docs_url="/docs" if settings.docs else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.docs else None,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=3600,
)
app.include_router(shop.router)
app.include_router(orders.router)
app.include_router(reviews.router)
app.include_router(account.router)
app.include_router(discounts.router)
app.include_router(admin.router)


# Uploaded product photos. On the VPS nginx serves /media/ itself and this is not reached.
app.mount("/media", StaticFiles(directory=settings.uploads_dir, check_dir=False), name="media")


@app.get("/health")
def health():
    return {"ok": True}
