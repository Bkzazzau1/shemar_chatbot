"""Server-side call to Google's Gemini model. The API key never reaches the browser."""
import httpx

from .config import get_settings


def enabled() -> bool:
    return bool(get_settings().gemini_api_key)


def answer(question: str, history: list, faqs: list, products: list) -> str:
    settings = get_settings()
    approved = "\n".join(f"{faq.intent}: {faq.answer}" for faq in faqs)
    catalogue = "\n".join(
        f"{p.name} — ₦{p.price_kobo // 100:,} ({p.category}){'' if p.in_stock else ' — out of stock'}"
        f"{' — sizes: ' + ', '.join(p.sizes) if p.sizes else ''}{' — colours: ' + ', '.join(p.colors) if p.colors else ''}"
        f"{' — about it: ' + ' '.join(p.description.split())[:600] if p.description else ''}"
        for p in products
    )
    instructions = "\n\n".join([
        "You are Shemar Concierge, a friendly customer service assistant for Shemar Collections, a women's fashion shop.",
        "Answer naturally and briefly in English, usually 1 to 3 sentences.",
        "Use the approved information and catalogue below, and never invent prices, stock availability, shipping prices, refund decisions, transaction status, addresses, or delivery guarantees.",
        "Ask a concise follow-up when the customer's request is unclear.",
        "You cannot look up orders, take payments, or hand over to live staff. Refer customers to verified shop contact channels for those matters.",
        "Never request passwords, card details or other sensitive information.",
        "Don't mention API implementation or the language model unless asked about it.",
        "CATALOGUE:\n" + catalogue,
        "APPROVED ANSWERS:\n" + approved,
    ])
    contents = [
        {"role": "user" if turn.sender == "user" else "model", "parts": [{"text": turn.text}]}
        for turn in history[-8:]
    ]
    # Gemini requires the conversation to open with the customer.
    while contents and contents[0]["role"] != "user":
        contents.pop(0)
    contents.append({"role": "user", "parts": [{"text": question}]})

    response = httpx.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent",
        headers={"x-goog-api-key": settings.gemini_api_key},
        json={
            "systemInstruction": {"parts": [{"text": instructions}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.35, "maxOutputTokens": 640},
        },
        timeout=20,
    )
    response.raise_for_status()
    parts = response.json()["candidates"][0]["content"]["parts"]
    text = "\n".join(part.get("text", "") for part in parts).strip()
    if not text:
        raise ValueError("Gemini returned no reply")
    return text
