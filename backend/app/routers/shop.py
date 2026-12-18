"""Public endpoints used by the shop site: FAQs, products, chat, feedback, support requests."""
import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import gemini, mailer, paystack, schemas
from ..db import get_db
from ..models import Conversation, DeliveryZone, Escalation, Faq, Feedback, Product, Setting
from ..security import limit

router = APIRouter()
log = logging.getLogger("shemar")


def all_faqs(db: Session) -> list[Faq]:
    return list(db.scalars(select(Faq).order_by(Faq.position, Faq.id)))


def visible_products(db: Session) -> list[Product]:
    return list(db.scalars(select(Product).where(Product.active, ~Product.deleted).order_by(Product.position, Product.id)))


def whatsapp_number(db: Session) -> str:
    """The shop's WhatsApp number as digits, or "" when the owner has not set one."""
    row = db.get(Setting, "whatsapp")
    return row.value if row else ""


@router.get("/config")
def config(db: Session = Depends(get_db)):
    """What the site needs to know before it shows the checkout and the WhatsApp button."""
    return {"payments": paystack.enabled(), "password_reset": mailer.can_send(), "whatsapp": whatsapp_number(db)}


@router.get("/faqs", response_model=list[schemas.FaqOut])
def list_faqs(db: Session = Depends(get_db)):
    return all_faqs(db)


@router.get("/products", response_model=list[schemas.ProductOut])
def list_products(db: Session = Depends(get_db)):
    return visible_products(db)


def delivery_zones(db: Session) -> list[DeliveryZone]:
    return list(db.scalars(select(DeliveryZone).order_by(DeliveryZone.position, DeliveryZone.id)))


@router.get("/delivery-zones", response_model=list[schemas.DeliveryZoneOut])
def list_delivery_zones(db: Session = Depends(get_db)):
    return delivery_zones(db)


@router.post("/chat", response_model=schemas.ChatOut, dependencies=[Depends(limit("chat", 20, 60))])
def chat(body: schemas.ChatIn, db: Session = Depends(get_db)):
    answer, intent = body.prepared_answer, body.prepared_intent
    if gemini.enabled():
        try:
            answer = gemini.answer(body.question, body.history, all_faqs(db), visible_products(db))
            intent = "gemini"
        except Exception as error:  # Any Gemini failure falls back to the prepared answer.
            log.warning("Gemini failed, using the prepared answer: %s", error)
    row = Conversation(session_id=body.session_id, question=body.question, answer=answer, intent=intent)
    db.add(row)
    db.commit()
    return schemas.ChatOut(id=row.id, answer=answer, intent=intent)


def own_conversation(db: Session, conversation_id: int, session_id: str) -> Conversation:
    row = db.get(Conversation, conversation_id)
    if not row or row.session_id != session_id:
        raise HTTPException(404, "Conversation not found.")
    return row


@router.post("/feedback", status_code=201, dependencies=[Depends(limit("feedback", 30, 60))])
def add_feedback(body: schemas.FeedbackIn, db: Session = Depends(get_db)):
    own_conversation(db, body.conversation_id, body.session_id)
    row = db.scalar(select(Feedback).where(Feedback.conversation_id == body.conversation_id))
    if row:
        row.rating = body.rating
    else:
        db.add(Feedback(conversation_id=body.conversation_id, rating=body.rating))
    db.commit()
    return {"ok": True}


@router.post("/escalations", status_code=201, dependencies=[Depends(limit("escalation", 10, 600))])
def add_escalation(body: schemas.EscalationIn, db: Session = Depends(get_db)):
    own_conversation(db, body.conversation_id, body.session_id)
    row = db.scalar(select(Escalation).where(Escalation.conversation_id == body.conversation_id))
    if row:
        row.contact = body.contact or row.contact
    else:
        db.add(Escalation(conversation_id=body.conversation_id, contact=body.contact))
    db.commit()
    return {"ok": True}
