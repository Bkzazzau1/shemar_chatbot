import json
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import Faq, Product

DATA = Path(__file__).parent / "seed_data"


def seed(db: Session) -> None:
    """Fills empty FAQ and product tables with the starting set. Never touches existing rows."""
    if not db.scalar(select(func.count()).select_from(Faq)):
        for position, row in enumerate(json.loads((DATA / "faqs.json").read_text(encoding="utf-8"))):
            db.add(Faq(position=position, **row))
    if not db.scalar(select(func.count()).select_from(Product)):
        for position, row in enumerate(json.loads((DATA / "products.json").read_text(encoding="utf-8"))):
            db.add(Product(position=position, **row))
    db.commit()
