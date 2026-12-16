import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import get_settings
from .db import Base, SessionLocal, engine
from .routers import admin, orders, shop
from .seed import seed

logging.basicConfig(level=logging.INFO)
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
    yield


app = FastAPI(
    title="Shemar Collection API",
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
app.include_router(admin.router)


# Uploaded product photos. On the VPS nginx serves /media/ itself and this is not reached.
app.mount("/media", StaticFiles(directory=settings.uploads_dir, check_dir=False), name="media")


@app.get("/health")
def health():
    return {"ok": True}
