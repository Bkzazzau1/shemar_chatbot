import hashlib
import hmac
import json

from app import gemini, mailer, paystack
from app.config import get_settings
from app.security import limiter

SESSION = "session-abc-123"
CHAT = {"session_id": SESSION, "question": "Do you deliver to Kano?",
        "prepared_answer": "Delivery is available.", "prepared_intent": "delivery"}
CUSTOMER = {"customer_name": "Amina Bello", "email": "amina@example.com", "phone": "+234 801 234 5678",
            "address": "12 Zoo Road, Kano"}


def chat(client, **extra):
    return client.post("/chat", json={**CHAT, **extra})


def order(client, items=None):
    return client.post("/orders", json={**CUSTOMER, "items": items or [{"product_id": 1, "quantity": 2}]})


# Catalogue and FAQs

def test_seeded_faqs_and_products_are_public(client):
    faqs = client.get("/faqs").json()
    assert len(faqs) == 58 and faqs[0]["intent"] == "greeting"
    products = client.get("/products").json()
    assert len(products) == 9
    assert products[0] == {"id": 1, "name": "Luxury Black Evening Dress", "category": "Fashion Dress",
                           "price_kobo": 5800000, "rating": None, "review_count": 0, "description": None, "image": "dress", "image_back": None,
                           "spin_images": [], "sizes": [], "colors": [], "gallery": [], "stock": {},
                           "in_stock": True}


def test_cors_allows_only_the_shop(client):
    allowed = client.get("/faqs", headers={"Origin": "https://shemar.store"})
    assert allowed.headers["access-control-allow-origin"] == "https://shemar.store"
    other = client.get("/faqs", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in other.headers


# Chat

def test_chat_stores_the_prepared_answer_when_ai_is_off(client, admin):
    reply = chat(client).json()
    assert reply["answer"] == "Delivery is available." and reply["intent"] == "delivery"
    rows = client.get("/admin/conversations", headers=admin).json()
    assert [(r["id"], r["question"], r["intent"]) for r in rows] == [(reply["id"], "Do you deliver to Kano?", "delivery")]


def test_chat_uses_gemini_when_configured(client, monkeypatch):
    get_settings().gemini_api_key = "key"
    seen = {}

    def fake(question, history, faqs, products):
        seen.update(question=question, history=len(history), faqs=len(faqs), products=len(products))
        return "Yes, we deliver to Kano."

    monkeypatch.setattr(gemini, "answer", fake)
    reply = chat(client, history=[{"sender": "user", "text": "Hi"}, {"sender": "bot", "text": "Hello"}]).json()
    assert reply["answer"] == "Yes, we deliver to Kano." and reply["intent"] == "gemini"
    assert seen == {"question": "Do you deliver to Kano?", "history": 2, "faqs": 58, "products": 9}


def test_chat_falls_back_when_gemini_fails(client, monkeypatch):
    get_settings().gemini_api_key = "key"

    def broken(*args):
        raise RuntimeError("down")

    monkeypatch.setattr(gemini, "answer", broken)
    reply = chat(client).json()
    assert reply["answer"] == "Delivery is available." and reply["intent"] == "delivery"


def test_chat_rejects_bad_input_and_is_rate_limited(client):
    assert chat(client, question="").status_code == 422
    assert chat(client, session_id="x").status_code == 422
    limiter.hits.clear()
    statuses = [chat(client).status_code for _ in range(21)]
    assert statuses[:20] == [200] * 20 and statuses[20] == 429


def test_feedback_and_escalation_need_the_owning_session(client, admin):
    conversation_id = chat(client).json()["id"]
    stranger = {"conversation_id": conversation_id, "session_id": "someone-else-1"}
    assert client.post("/feedback", json={**stranger, "rating": "Helpful"}).status_code == 404
    assert client.post("/escalations", json=stranger).status_code == 404

    mine = {"conversation_id": conversation_id, "session_id": SESSION}
    assert client.post("/feedback", json={**mine, "rating": "Helpful"}).status_code == 201
    assert client.post("/feedback", json={**mine, "rating": "Not helpful"}).status_code == 201
    assert client.post("/feedback", json={**mine, "rating": "Great"}).status_code == 422
    feedback = client.get("/admin/feedback", headers=admin).json()
    assert [(f["rating"], f["question"]) for f in feedback] == [("Not helpful", "Do you deliver to Kano?")]

    assert client.post("/escalations", json={**mine, "contact": "0801 234 5678"}).status_code == 201
    assert client.post("/escalations", json=mine).status_code == 201
    rows = client.get("/admin/escalations", headers=admin).json()
    assert len(rows) == 1 and rows[0]["status"] == "Pending" and rows[0]["contact"] == "0801 234 5678"
    changed = client.patch(f"/admin/escalations/{rows[0]['id']}", json={"status": "Resolved"}, headers=admin)
    assert changed.json()["status"] == "Resolved"
    assert client.get("/admin/summary", headers=admin).json()["pending_escalations"] == 0


# Admin

def test_admin_routes_need_a_valid_token(client):
    for path in ("summary", "conversations", "feedback", "escalations", "products", "orders"):
        assert client.get(f"/admin/{path}").status_code == 401
    assert client.get("/admin/summary", headers={"Authorization": "Bearer nonsense"}).status_code == 401
    assert client.post("/admin/faqs", json={"intent": "x", "keywords": ["x"], "answer": "x"}).status_code == 401
    assert client.delete("/admin/faqs/1").status_code == 401
    assert client.patch("/admin/orders/1", json={"status": "paid"}).status_code == 401


def test_login_rejects_wrong_password_and_locks_out(client):
    wrong = {"username": "owner", "password": "wrong"}
    assert client.post("/admin/login", json=wrong).status_code == 401
    assert client.post("/admin/login", json={"username": "nobody", "password": "correct-horse-1"}).status_code == 401
    for _ in range(6):
        client.post("/admin/login", json=wrong)
    assert client.post("/admin/login", json={"username": "owner", "password": "correct-horse-1"}).status_code == 429


def test_admin_can_change_password(client, admin):
    bad = client.post("/admin/password", headers=admin, json={"current_password": "nope", "new_password": "another-pass-22"})
    assert bad.status_code == 403
    short = client.post("/admin/password", headers=admin, json={"current_password": "correct-horse-1", "new_password": "short"})
    assert short.status_code == 422
    ok = client.post("/admin/password", headers=admin, json={"current_password": "correct-horse-1", "new_password": "another-pass-22"})
    assert ok.status_code == 200
    assert client.post("/admin/login", json={"username": "owner", "password": "correct-horse-1"}).status_code == 401
    assert client.post("/admin/login", json={"username": "owner", "password": "another-pass-22"}).status_code == 200


def test_admin_manages_faqs(client, admin):
    new = {"intent": "pop_up_shop", "keywords": ["where are you", "location"], "answer": "We are online."}
    created = client.post("/admin/faqs", json=new, headers=admin)
    assert created.status_code == 201
    faq_id = created.json()["id"]
    assert client.get("/faqs").json()[-1]["intent"] == "pop_up_shop"
    assert client.post("/admin/faqs", json=new, headers=admin).status_code == 409
    assert client.post("/admin/faqs", json={**new, "intent": "Bad Intent"}, headers=admin).status_code == 422
    assert client.put(f"/admin/faqs/{faq_id}", json={**new, "intent": "greeting"}, headers=admin).status_code == 409
    updated = client.put(f"/admin/faqs/{faq_id}", json={**new, "answer": "Kano."}, headers=admin)
    assert updated.json()["answer"] == "Kano."
    assert client.delete(f"/admin/faqs/{faq_id}", headers=admin).status_code == 204
    assert client.delete(f"/admin/faqs/{faq_id}", headers=admin).status_code == 404
    assert len(client.get("/faqs").json()) == 58


def test_admin_manages_products(client, admin):
    new = {"name": "Silk Hijab", "category": "Scarf", "price_kobo": 900000}
    created = client.post("/admin/products", json=new, headers=admin).json()
    assert created["active"] and created["in_stock"]
    assert client.post("/admin/products", json={**new, "price_kobo": 0}, headers=admin).status_code == 422
    hidden = client.put(f"/admin/products/{created['id']}", json={**new, "active": False}, headers=admin)
    assert hidden.json()["active"] is False
    assert all(p["id"] != created["id"] for p in client.get("/products").json())
    assert len(client.get("/admin/products", headers=admin).json()) == 10
    photos = {"image": "https://api.example.com/media/front.webp", "image_back": "https://api.example.com/media/back.webp#cutout"}
    shown = client.put(f"/admin/products/{created['id']}", json={**new, **photos}, headers=admin).json()
    assert shown["image_back"] == photos["image_back"]
    assert client.get("/products").json()[-1]["image_back"] == photos["image_back"]
    assert shown["spin_images"] == [] and shown["description"] is None
    about = "  Flowing crepe, fully lined.\n\nDry clean only.  "
    described = client.put(f"/admin/products/{created['id']}", json={**new, "description": about}, headers=admin).json()
    assert described["description"] == about.strip()
    assert client.get("/products").json()[-1]["description"] == about.strip()
    assert client.put(f"/admin/products/{created['id']}", json={**new, "description": "x" * 3001}, headers=admin).status_code == 422
    spin = [f"https://api.example.com/media/spin{n}.webp" for n in range(12)]
    turned = client.put(f"/admin/products/{created['id']}", json={**new, "spin_images": spin}, headers=admin).json()
    assert turned["spin_images"] == spin
    assert client.get("/products").json()[-1]["spin_images"] == spin
    too_many = client.put(f"/admin/products/{created['id']}", json={**new, "spin_images": spin * 7}, headers=admin)
    assert too_many.status_code == 422


def test_sizes_and_colours_are_chosen_per_order_line(client, admin):
    row = client.get("/admin/products", headers=admin).json()[0]
    options = {**row, "sizes": ["S", "M", "L"], "colors": ["Black", "Wine"]}
    assert client.put("/admin/products/1", json=options, headers=admin).json()["sizes"] == ["S", "M", "L"]
    assert client.get("/products").json()[0]["colors"] == ["Black", "Wine"]
    repeated = client.put("/admin/products/1", json={**options, "sizes": ["M", "m"]}, headers=admin)
    assert repeated.status_code == 422

    missing = order(client, [{"product_id": 1, "quantity": 1}])
    assert missing.status_code == 422 and missing.json()["detail"] == "Choose a size for Luxury Black Evening Dress."
    assert order(client, [{"product_id": 1, "quantity": 1, "size": "M"}]).json()["detail"].startswith("Choose a colour")
    assert order(client, [{"product_id": 1, "quantity": 1, "size": "XXL", "color": "Black"}]).status_code == 422

    placed = order(client, [
        {"product_id": 1, "quantity": 1, "size": "m", "color": "black"},
        {"product_id": 1, "quantity": 2, "size": "M", "color": "Black"},
        {"product_id": 1, "quantity": 1, "size": "L", "color": "Wine"},
        {"product_id": 3, "quantity": 1, "size": "M"},  # This piece has no sizes, so the size is dropped.
    ])
    assert placed.status_code == 201
    lines = [(i["product_id"], i["size"], i["color"], i["quantity"]) for i in placed.json()["items"]]
    assert lines == [(1, "M", "Black", 3), (1, "L", "Wine", 1), (3, None, None, 1)]
    assert placed.json()["total_kobo"] == 4 * 5800000 + 4500000
    too_many = order(client, [{"product_id": 1, "quantity": 15, "size": "S", "color": "Black"},
                              {"product_id": 1, "quantity": 6, "size": "L", "color": "Black"}])
    assert too_many.status_code == 422


def test_stock_is_counted_per_size_and_colour(client, admin):
    row = client.get("/admin/products", headers=admin).json()[0]
    counted = {**row, "sizes": ["M", "L"], "colors": ["Black", "Wine"],
               "stock": {"M|Black": 3, "L|Black": 0, "XL|Black": 9}, "gallery": ["https://api.example.com/media/side.webp"]}
    saved = client.put("/admin/products/1", json=counted, headers=admin).json()
    assert saved["stock"] == {"M|Black": 3, "L|Black": 0}  # XL is not a size of this piece.
    assert client.get("/products").json()[0]["gallery"] == counted["gallery"]
    assert client.put("/admin/products/1", json={**counted, "stock": {"M|Black": -1}}, headers=admin).status_code == 422

    pick = lambda size, color, quantity: order(client, [{"product_id": 1, "quantity": quantity, "size": size, "color": color}])
    assert pick("L", "Black", 1).json()["detail"] == "Luxury Black Evening Dress (size L, Black) is sold out."
    assert pick("M", "Black", 4).json()["detail"] == "Only 3 of Luxury Black Evening Dress (size M, Black) left."
    placed = pick("M", "Black", 2)
    assert placed.status_code == 201
    assert client.get("/products").json()[0]["stock"] == {"M|Black": 1, "L|Black": 0}
    assert pick("M", "Black", 2).status_code == 422
    assert pick("M", "Wine", 5).status_code == 201  # Not counted, so not limited.

    order_id = next(o["id"] for o in client.get("/admin/orders", headers=admin).json() if o["reference"] == placed.json()["reference"])
    client.patch(f"/admin/orders/{order_id}", json={"status": "cancelled"}, headers=admin)
    assert client.get("/products").json()[0]["stock"]["M|Black"] == 3
    client.patch(f"/admin/orders/{order_id}", json={"status": "processing"}, headers=admin)
    assert client.get("/products").json()[0]["stock"]["M|Black"] == 1

    # A piece without sizes or colours has one count.
    bag = client.get("/admin/products", headers=admin).json()[2]
    client.put("/admin/products/3", json={**bag, "stock": {"|": 1}}, headers=admin)
    assert order(client, [{"product_id": 3, "quantity": 2}]).json()["detail"] == "Only 1 of Elegant Ladies Handbag left."
    assert order(client, [{"product_id": 3, "quantity": 1}]).status_code == 201
    assert order(client, [{"product_id": 3, "quantity": 1}]).json()["detail"] == "Elegant Ladies Handbag is sold out."


def test_only_buyers_review_and_the_rating_is_their_average(client, admin):
    reference = order(client, [{"product_id": 1, "quantity": 1}]).json()["reference"]
    order_id = client.get("/admin/orders", headers=admin).json()[0]["id"]
    review = {"reference": reference, "email": CUSTOMER["email"], "name": "Amina", "rating": 5, "comment": "Lovely fit."}
    post = lambda body, product=1: client.post(f"/products/{product}/reviews", json=body)

    assert post(review).json()["detail"] == "You can review this piece once your order has been paid for."
    client.patch(f"/admin/orders/{order_id}", json={"status": "paid"}, headers=admin)
    assert post({**review, "email": "someone@else.com"}).status_code == 404
    assert post(review, product=3).json()["detail"] == "That order does not include this piece."
    assert post({**review, "rating": 6}).status_code == 422

    created = post(review)
    assert created.status_code == 201 and set(created.json()) == {"id", "name", "rating", "comment", "created_at"}
    assert [r["comment"] for r in client.get("/products/1/reviews").json()] == ["Lovely fit."]
    first = client.get("/products").json()[0]
    assert (first["rating"], first["review_count"]) == (5.0, 1)

    # The same order again rewrites its review; a second order adds one.
    assert post({**review, "rating": 4, "comment": None}).status_code == 201
    assert len(client.get("/products/1/reviews").json()) == 1
    second = order(client, [{"product_id": 1, "quantity": 1}]).json()["reference"]
    client.patch(f"/admin/orders/{order_id + 1}", json={"status": "delivered"}, headers=admin)
    assert post({**review, "reference": second, "name": "Bola", "rating": 1}).status_code == 201
    first = client.get("/products").json()[0]
    assert (first["rating"], first["review_count"]) == (2.5, 2)

    listed = client.get("/admin/reviews", headers=admin).json()
    assert client.get("/admin/reviews").status_code == 401
    assert listed[0]["name"] == "Bola" and listed[0]["order_reference"] == second
    assert listed[0]["product_name"] == "Luxury Black Evening Dress"
    hidden = client.patch(f"/admin/reviews/{listed[0]['id']}", json={"hidden": True}, headers=admin)
    assert hidden.json()["hidden"] is True
    assert [r["name"] for r in client.get("/products/1/reviews").json()] == ["Amina"]
    assert client.get("/products").json()[0]["rating"] == 4.0
    assert post({**review, "reference": second, "name": "Bola", "rating": 1}).status_code == 409
    assert client.delete(f"/admin/reviews/{listed[1]['id']}", headers=admin).status_code == 204
    first = client.get("/products").json()[0]
    assert (first["rating"], first["review_count"]) == (None, 0)


# Discount codes

def test_discount_codes_at_checkout(client, admin):
    make = lambda **fields: client.post("/admin/discounts", headers=admin, json={"code": "welcome10", "kind": "percent", "value": 10, **fields})
    assert client.post("/admin/discounts", json={"code": "X10", "kind": "percent", "value": 10}).status_code == 401
    assert make(value=95).status_code == 422
    ten = make(min_subtotal_kobo=5000000).json()
    assert ten["code"] == "WELCOME10" and ten["used"] == 0
    assert make().status_code == 409
    check = lambda code, subtotal: client.post("/discounts/check", json={"code": code, "subtotal_kobo": subtotal})
    assert check("nope", 9000000).json()["detail"] == "That discount code is not valid."
    assert check("Welcome10", 4000000).json()["detail"] == "That code is for orders of ₦50,000 or more before delivery."
    assert check(" welcome10 ", 5800000).json() == {"code": "WELCOME10", "kind": "percent", "value": 10,
                                                   "min_subtotal_kobo": 5000000, "discount_kobo": 580000}

    client.post("/admin/delivery-zones", json={"name": "Kano", "fee_kobo": 250000}, headers=admin)
    zone = client.get("/delivery-zones").json()[0]["id"]
    buy = lambda code, items=None: client.post("/orders", json={**CUSTOMER, "delivery_zone_id": zone, "discount_code": code,
                                                                "items": items or [{"product_id": 1, "quantity": 1}]})
    assert buy("NOPE").status_code == 422
    placed = buy("welcome10").json()
    # 10% off the ₦58,000 dress; delivery is not discounted.
    assert (placed["discount_code"], placed["discount_kobo"], placed["total_kobo"]) == ("WELCOME10", 580000, 5800000 - 580000 + 250000)
    assert client.get("/admin/discounts", headers=admin).json()[0]["used"] == 1
    assert client.get("/admin/orders", headers=admin).json()[0]["discount_kobo"] == 580000

    # A fixed amount, usable once; cancelling the order gives the use back.
    client.post("/admin/discounts", headers=admin, json={"code": "GIFT5K", "kind": "fixed", "value": 500000, "max_uses": 1})
    assert check("GIFT5K", 500000).json()["detail"] == "That code is for orders above ₦5,000 before delivery."
    first = buy("gift5k").json()
    assert first["total_kobo"] == 5800000 - 500000 + 250000
    assert buy("GIFT5K").json()["detail"] == "That discount code has been used up."
    order_id = client.get("/admin/orders", headers=admin).json()[0]["id"]
    client.patch(f"/admin/orders/{order_id}", json={"status": "cancelled"}, headers=admin)
    assert buy("GIFT5K").status_code == 201

    # Switched off, expired and deleted codes stop working; past orders keep their discount.
    row = client.get("/admin/discounts", headers=admin).json()[-1]
    off = {**row, "active": False}
    assert client.put(f"/admin/discounts/{row['id']}", json=off, headers=admin).json()["active"] is False
    assert buy("WELCOME10").status_code == 422
    client.put(f"/admin/discounts/{row['id']}", json={**row, "expires_at": "2020-01-01T00:00:00Z"}, headers=admin)
    assert check("WELCOME10", 9000000).status_code == 422
    assert client.delete(f"/admin/discounts/{row['id']}", headers=admin).status_code == 204
    assert client.get(f"/orders/{placed['reference']}", params={"email": CUSTOMER["email"]}).json()["discount_kobo"] == 580000


# Customer accounts

def test_customer_account_sign_in_profile_wishlist_and_orders(client, admin):
    person = {"name": "Amina Bello", "email": "Amina@Example.com", "password": "silk-and-gold"}
    assert client.post("/account/register", json={**person, "password": "short"}).status_code == 422
    made = client.post("/account/register", json=person)
    assert made.status_code == 201 and made.json()["customer"]["email"] == "amina@example.com"
    assert "password" not in str(made.json()["customer"])
    assert client.post("/account/register", json=person).status_code == 409
    me = {"Authorization": f"Bearer {made.json()['token']}"}

    assert client.post("/account/login", json={"email": "amina@example.com", "password": "wrong"}).status_code == 401
    assert client.post("/account/login", json={"email": "AMINA@example.com", "password": "silk-and-gold"}).status_code == 200
    assert client.get("/account").status_code == 401

    # Neither kind of sign-in opens the other's doors.
    assert client.get("/admin/orders", headers=me).status_code == 401
    assert client.get("/account", headers=admin).status_code == 401

    saved = client.put("/account", json={"name": "Amina B.", "phone": "0801 234 5678", "address": "12 Zoo Road, Kano"}, headers=me)
    assert saved.json()["address"] == "12 Zoo Road, Kano"
    assert client.put("/account/wishlist", json={"product_ids": [3, 1, 3, 9999]}, headers=me).json()["wishlist"] == [3, 1]
    assert client.get("/account", headers=me).json()["wishlist"] == [3, 1]

    # Only orders placed while signed in are in the account, even when the email is the same.
    order(client)
    mine = client.post("/orders", json={**CUSTOMER, "items": [{"product_id": 3, "quantity": 1}]}, headers=me).json()
    listed = client.get("/account/orders", headers=me).json()
    assert [o["reference"] for o in listed] == [mine["reference"]] and listed[0]["items"][0]["name"] == "Elegant Ladies Handbag"
    people = client.get("/admin/customers", headers=admin).json()
    assert [(p["email"], p["orders"]) for p in people] == [("amina@example.com", 1)]
    assert client.get("/admin/customers").status_code == 401

    # A new password signs the old sign-in out.
    assert client.post("/account/password", json={"current_password": "nope", "new_password": "linen-and-lace"}, headers=me).status_code == 403
    changed = client.post("/account/password", json={"current_password": "silk-and-gold", "new_password": "linen-and-lace"}, headers=me)
    assert client.get("/account", headers=me).status_code == 401
    assert client.get("/account", headers={"Authorization": f"Bearer {changed.json()['token']}"}).status_code == 200


def test_password_reset_by_emailed_code(client, monkeypatch):
    from app import mailer
    from app.config import get_settings
    client.post("/account/register", json={"name": "Bola Ade", "email": "bola@example.com", "password": "first-password"})
    assert client.get("/config").json()["password_reset"] is False
    assert client.post("/account/forgot", json={"email": "bola@example.com"}).status_code == 503

    sent = []
    monkeypatch.setattr(mailer, "send", lambda subject, body, reply_to=None, to=None: sent.append((to, body)))
    get_settings().smtp_host = "smtp.example.com"
    assert client.get("/config").json()["password_reset"] is True
    assert client.post("/account/forgot", json={"email": "nobody@example.com"}).json() == {"ok": True}
    assert sent == []
    assert client.post("/account/forgot", json={"email": "Bola@example.com"}).json() == {"ok": True}
    to, body = sent[0]
    code = body.split("code is: ")[1][:6]
    assert to == "bola@example.com" and code.isdigit()

    wrong = "000000" if code != "000000" else "111111"
    reset = lambda c: client.post("/account/reset", json={"email": "bola@example.com", "code": c, "new_password": "second-password"})
    assert reset(wrong).status_code == 400
    assert reset(code).status_code == 200
    assert reset(code).status_code == 400  # A code works once.
    assert client.post("/account/login", json={"email": "bola@example.com", "password": "second-password"}).status_code == 200
    assert client.post("/account/login", json={"email": "bola@example.com", "password": "first-password"}).status_code == 401

    # Five wrong guesses end the code.
    client.post("/account/forgot", json={"email": "bola@example.com"})
    code = sent[1][1].split("code is: ")[1][:6]
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        assert reset(wrong).status_code == 400
    assert reset(code).status_code == 400


# Orders

def test_order_total_comes_from_database_prices(client, admin):
    response = order(client, [{"product_id": 1, "quantity": 2}, {"product_id": 3, "quantity": 1},
                              {"product_id": 1, "quantity": 1}])
    assert response.status_code == 201
    body = response.json()
    assert body["reference"].startswith("SHM-") and body["status"] == "pending_payment"
    assert body["total_kobo"] == 3 * 5800000 + 4500000
    assert sorted((i["product_id"], i["quantity"]) for i in body["items"]) == [(1, 3), (3, 1)]
    assert "email" not in body
    listed = client.get("/admin/orders", headers=admin).json()
    assert listed[0]["email"] == "amina@example.com" and listed[0]["address"] == "12 Zoo Road, Kano"


def test_order_rejects_unsellable_items_and_bad_details(client, admin):
    assert order(client, [{"product_id": 999, "quantity": 1}]).status_code == 422
    assert order(client, [{"product_id": 1, "quantity": 0}]).status_code == 422
    assert order(client, [{"product_id": 1, "quantity": 15}, {"product_id": 1, "quantity": 15}]).status_code == 422
    assert client.post("/orders", json={**CUSTOMER, "email": "not-an-email", "items": [{"product_id": 1, "quantity": 1}]}).status_code == 422
    assert client.post("/orders", json={**CUSTOMER, "items": []}).status_code == 422
    product = {"name": "Luxury Black Evening Dress", "category": "Fashion Dress", "price_kobo": 5800000}
    client.put("/admin/products/1", json={**product, "in_stock": False}, headers=admin)
    assert order(client).status_code == 422
    client.put("/admin/products/1", json={**product, "active": False}, headers=admin)
    assert order(client).status_code == 422


def test_order_lookup_needs_the_matching_email(client):
    reference = order(client).json()["reference"]
    assert client.get(f"/orders/{reference}", params={"email": "AMINA@example.com"}).status_code == 200
    assert client.get(f"/orders/{reference.lower()}", params={"email": "amina@example.com"}).status_code == 200
    assert client.get(f"/orders/{reference}", params={"email": "other@example.com"}).status_code == 404
    assert client.get("/orders/SHM-NOPE", params={"email": "amina@example.com"}).status_code == 404
    assert client.get(f"/orders/{reference}").status_code == 422


def test_admin_changes_order_status(client, admin):
    order(client)
    order_id = client.get("/admin/orders", headers=admin).json()[0]["id"]
    shipped = client.patch(f"/admin/orders/{order_id}", json={"status": "shipped"}, headers=admin).json()
    assert shipped["status"] == "shipped" and shipped["paid_at"] is None  # Shipping is not proof of payment.
    paid = client.patch(f"/admin/orders/{order_id}", json={"status": "paid"}, headers=admin).json()
    assert paid["paid_at"]
    again = client.patch(f"/admin/orders/{order_id}", json={"status": "delivered"}, headers=admin).json()
    # The test database drops the time zone when it reads a value back; the moment is the same.
    assert again["paid_at"].rstrip("Z") == paid["paid_at"].rstrip("Z")
    assert client.patch(f"/admin/orders/{order_id}", json={"status": "lost"}, headers=admin).status_code == 422


# Payments

def enable_paystack(monkeypatch, verify_result=None):
    get_settings().paystack_secret_key = "sk_test_secret"
    started = []

    def initialize(email, amount_kobo, reference, order_reference):
        started.append((email, amount_kobo, reference, order_reference))
        return f"https://checkout.paystack.com/{reference}"

    monkeypatch.setattr(paystack, "initialize", initialize)
    monkeypatch.setattr(paystack, "verify", lambda reference: verify_result(reference))
    return started


def webhook(client, payload, secret="sk_test_secret"):
    body = json.dumps(payload).encode()
    signature = hmac.new(secret.encode(), body, hashlib.sha512).hexdigest()
    return client.post("/payments/paystack/webhook", content=body,
                       headers={"x-paystack-signature": signature, "Content-Type": "application/json"})


def charge(reference, amount, status="success", currency="NGN"):
    return {"event": "charge.success", "data": {"reference": reference, "amount": amount,
                                                "currency": currency, "status": status, "channel": "card"}}


def test_config_reports_whether_payment_is_on(client):
    assert client.get("/config").json() == {"payments": False, "password_reset": False, "whatsapp": ""}
    get_settings().paystack_secret_key = "sk_test_secret"
    assert client.get("/config").json()["payments"] is True


def test_payment_is_off_without_a_key(client):
    reference = order(client).json()["reference"]
    assert client.post(f"/orders/{reference}/pay", json={"email": "amina@example.com"}).status_code == 503
    assert webhook(client, charge("x", 1)).status_code == 401


def test_pay_then_webhook_marks_the_order_paid(client, monkeypatch):
    started = enable_paystack(monkeypatch)
    placed = order(client).json()
    reference, total = placed["reference"], placed["total_kobo"]
    assert client.post(f"/orders/{reference}/pay", json={"email": "wrong@example.com"}).status_code == 404
    pay = client.post(f"/orders/{reference}/pay", json={"email": "amina@example.com"}).json()
    assert pay == {"payment_reference": f"{reference}-1", "authorization_url": f"https://checkout.paystack.com/{reference}-1"}
    assert started == [("amina@example.com", total, f"{reference}-1", reference)]
    # A second attempt gets a new reference.
    assert client.post(f"/orders/{reference}/pay", json={"email": "amina@example.com"}).json()["payment_reference"] == f"{reference}-2"

    assert webhook(client, charge(f"{reference}-1", total)).status_code == 200
    paid = client.get(f"/orders/{reference}", params={"email": "amina@example.com"}).json()
    assert paid["status"] == "paid" and paid["paid_at"]
    assert webhook(client, charge(f"{reference}-1", total)).status_code == 200  # Paystack may repeat it.
    assert client.post(f"/orders/{reference}/pay", json={"email": "amina@example.com"}).status_code == 409


def test_webhook_rejects_bad_signature_and_wrong_amount(client, monkeypatch):
    enable_paystack(monkeypatch)
    placed = order(client).json()
    reference, total = placed["reference"], placed["total_kobo"]
    client.post(f"/orders/{reference}/pay", json={"email": "amina@example.com"})
    status = lambda: client.get(f"/orders/{reference}", params={"email": "amina@example.com"}).json()["status"]

    assert webhook(client, charge(f"{reference}-1", total), secret="attacker").status_code == 401
    assert client.post("/payments/paystack/webhook", json=charge(f"{reference}-1", total)).status_code == 401
    assert status() == "pending_payment"
    assert webhook(client, charge(f"{reference}-1", 100)).status_code == 200
    assert webhook(client, charge(f"{reference}-1", total, currency="USD")).status_code == 200
    assert webhook(client, charge("SHM-UNKNOWN-1", total)).status_code == 200
    assert webhook(client, {"event": "transfer.success", "data": {"reference": f"{reference}-1", "amount": total, "currency": "NGN", "status": "success"}}).status_code == 200
    assert status() == "pending_payment"


def test_verify_endpoint_confirms_payment_with_paystack(client, monkeypatch):
    result = {"status": "abandoned"}
    enable_paystack(monkeypatch, lambda reference: {"reference": reference, "currency": "NGN", **result})
    placed = order(client).json()
    reference, total = placed["reference"], placed["total_kobo"]
    assert client.get("/payments/verify/SHM-NOPE-1").status_code == 404
    client.post(f"/orders/{reference}/pay", json={"email": "amina@example.com"})
    client.post(f"/orders/{reference}/pay", json={"email": "amina@example.com"})

    first = client.get(f"/payments/verify/{reference}-1").json()
    assert first == {"order_reference": reference, "order_status": "pending_payment", "payment_status": "failed"}
    result.update(status="success", amount=total)
    second = client.get(f"/payments/verify/{reference}-2").json()
    assert second == {"order_reference": reference, "order_status": "paid", "payment_status": "success"}


def test_paystack_failure_starting_a_payment_is_reported(client, monkeypatch):
    enable_paystack(monkeypatch)

    def broken(*args):
        raise RuntimeError("down")

    monkeypatch.setattr(paystack, "initialize", broken)
    reference = order(client).json()["reference"]
    assert client.post(f"/orders/{reference}/pay", json={"email": "amina@example.com"}).status_code == 502


# Order alerts

def enable_alerts(monkeypatch, fail=False):
    settings = get_settings()
    settings.smtp_host, settings.order_alert_to = "mail.example.com", "owner@example.com, sales@example.com"
    sent = []

    def send(subject, body, reply_to=None):
        if fail:
            raise OSError("mail server down")
        sent.append((subject, body, reply_to))

    monkeypatch.setattr(mailer, "send", send)
    return sent


def test_no_alert_is_attempted_when_alerts_are_off(client, monkeypatch):
    def send(*args, **kwargs):
        raise AssertionError("must not send")

    monkeypatch.setattr(mailer, "send", send)
    assert order(client).status_code == 201


def test_new_order_emails_the_shop(client, monkeypatch, admin):
    sent = enable_alerts(monkeypatch)
    placed = client.post("/orders", json={**CUSTOMER, "note": "Size M", "items": [{"product_id": 3, "quantity": 2}]}).json()
    assert len(sent) == 1
    subject, body, reply_to = sent[0]
    assert subject == f"New order: {placed['reference']} (₦90,000)"
    assert reply_to == "amina@example.com"
    for expected in ("2 x Elegant Ladies Handbag (₦45,000 each)", "Amina Bello", "+234 801 234 5678",
                     "12 Zoo Road, Kano", "Note: Size M", "not paid yet", "Delivery: not included in the total"):
        assert expected in body
    assert get_settings().alert_recipients == ["owner@example.com", "sales@example.com"]
    assert client.get("/admin/summary", headers=admin).json()["order_alerts"] is True


def test_order_is_still_placed_when_the_mail_server_fails(client, monkeypatch, admin):
    enable_alerts(monkeypatch, fail=True)
    assert order(client).status_code == 201
    assert len(client.get("/admin/orders", headers=admin).json()) == 1


def test_payment_emails_the_shop_once(client, monkeypatch):
    enable_paystack(monkeypatch)
    sent = enable_alerts(monkeypatch)
    placed = order(client).json()
    reference, total = placed["reference"], placed["total_kobo"]
    client.post(f"/orders/{reference}/pay", json={"email": "amina@example.com"})
    webhook(client, charge(f"{reference}-1", total))
    webhook(client, charge(f"{reference}-1", total))
    assert [subject.split(":")[0] for subject, _, _ in sent] == ["New order", "Payment received"]
    assert "paid online" in sent[1][1]


# Product photos

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


def test_admin_uploads_a_product_photo(client, admin, tmp_path):
    get_settings().uploads_dir = str(tmp_path)
    assert client.post("/admin/uploads", content=PNG).status_code == 401
    response = client.post("/admin/uploads", content=PNG, headers={**admin, "Content-Type": "image/png"})
    assert response.status_code == 201
    url = response.json()["url"]
    assert url.startswith("https://api.example.com/media/") and url.endswith(".png")
    saved = list(tmp_path.iterdir())
    assert len(saved) == 1 and saved[0].name == url.rsplit("/", 1)[1] and saved[0].read_bytes() == PNG
    jpeg = client.post("/admin/uploads", content=b"\xff\xd8\xff\xe0" + b"\x00" * 32, headers=admin)
    webp = client.post("/admin/uploads", content=b"RIFF\x00\x00\x00\x00WEBPVP8 " + b"\x00" * 32, headers=admin)
    assert jpeg.json()["url"].endswith(".jpg") and webp.json()["url"].endswith(".webp")


def test_upload_rejects_other_files_and_oversized_photos(client, admin, tmp_path):
    get_settings().uploads_dir = str(tmp_path)
    for body in (b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", b"<?php echo 1; ?>", b"MZ" + b"\x00" * 40, b""):
        assert client.post("/admin/uploads", content=body, headers={**admin, "Content-Type": "image/png"}).status_code == 415
    assert client.post("/admin/uploads", content=PNG + b"\x00" * (8 * 1024 * 1024), headers=admin).status_code == 413
    assert list(tmp_path.iterdir()) == []


# Delivery fees

def add_zone(client, admin, name, naira):
    return client.post("/admin/delivery-zones", json={"name": name, "fee_kobo": naira * 100}, headers=admin)


def test_without_delivery_areas_orders_have_no_fee(client):
    assert client.get("/delivery-zones").json() == []
    body = order(client).json()
    assert body["delivery_zone"] is None and body["delivery_fee_kobo"] == 0 and body["total_kobo"] == 2 * 5800000


def test_admin_manages_delivery_areas(client, admin):
    assert client.post("/admin/delivery-zones", json={"name": "Kaduna", "fee_kobo": 150000}).status_code == 401
    kaduna = add_zone(client, admin, "Kaduna", 1500).json()
    assert add_zone(client, admin, "kaduna", 2000).status_code == 409
    assert add_zone(client, admin, "Free pickup", 0).status_code == 201
    assert client.post("/admin/delivery-zones", json={"name": "Abuja", "fee_kobo": -1}, headers=admin).status_code == 422
    changed = client.put(f"/admin/delivery-zones/{kaduna['id']}", json={"name": "Kaduna city", "fee_kobo": 200000}, headers=admin)
    assert changed.json() == {"id": kaduna["id"], "name": "Kaduna city", "fee_kobo": 200000}
    assert [z["name"] for z in client.get("/delivery-zones").json()] == ["Kaduna city", "Free pickup"]
    assert client.delete(f"/admin/delivery-zones/{kaduna['id']}", headers=admin).status_code == 204
    assert client.delete(f"/admin/delivery-zones/{kaduna['id']}", headers=admin).status_code == 404


def test_delivery_fee_is_added_to_the_total_and_charged(client, admin, monkeypatch):
    zone = add_zone(client, admin, "Abuja", 3500).json()
    items = [{"product_id": 3, "quantity": 1}]
    assert client.post("/orders", json={**CUSTOMER, "items": items}).status_code == 422
    assert client.post("/orders", json={**CUSTOMER, "items": items, "delivery_zone_id": 999}).status_code == 422
    placed = client.post("/orders", json={**CUSTOMER, "items": items, "delivery_zone_id": zone["id"]}).json()
    assert placed["delivery_zone"] == "Abuja" and placed["delivery_fee_kobo"] == 350000
    assert placed["total_kobo"] == 4500000 + 350000

    # A later change to the area does not change the order, and Paystack is asked for the full total.
    client.put(f"/admin/delivery-zones/{zone['id']}", json={"name": "Abuja FCT", "fee_kobo": 900000}, headers=admin)
    listed = client.get("/admin/orders", headers=admin).json()[0]
    assert listed["delivery_zone"] == "Abuja" and listed["total_kobo"] == 4850000
    started = enable_paystack(monkeypatch)
    client.post(f"/orders/{placed['reference']}/pay", json={"email": "amina@example.com"})
    assert started[0][1] == 4850000


def test_order_alert_shows_the_delivery_fee(client, admin, monkeypatch):
    zone = add_zone(client, admin, "Kano", 2500).json()
    sent = enable_alerts(monkeypatch)
    client.post("/orders", json={**CUSTOMER, "items": [{"product_id": 3, "quantity": 1}], "delivery_zone_id": zone["id"]})
    assert "Delivery: Kano, ₦2,500 (included in the total)" in sent[0][1]
    assert sent[0][0].endswith("(₦47,500)")


def test_existing_orders_table_gains_the_delivery_columns(client):
    from sqlalchemy import inspect, text
    from app.db import engine
    from app.main import add_missing_columns
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE orders DROP COLUMN delivery_zone"))
        connection.execute(text("ALTER TABLE orders DROP COLUMN delivery_fee_kobo"))
    add_missing_columns()
    add_missing_columns()  # Running again changes nothing.
    names = {column["name"] for column in inspect(engine).get_columns("orders")}
    assert {"delivery_zone", "delivery_fee_kobo"} <= names
    assert order(client).status_code == 201


def test_whatsapp_number_is_set_by_the_admin_only(client, admin):
    assert client.put("/admin/whatsapp", json={"number": "+234 801 234 5678"}).status_code == 401
    saved = client.put("/admin/whatsapp", json={"number": "+234 801 234 5678"}, headers=admin)
    assert saved.status_code == 200 and saved.json() == {"whatsapp": "2348012345678"}
    assert client.get("/config").json()["whatsapp"] == "2348012345678"
    # A number written the local way gets Nigeria's country code.
    assert client.put("/admin/whatsapp", json={"number": "0803-555 0000"}, headers=admin).json() == {"whatsapp": "2348035550000"}
    for bad in ("12345", "call me", "+234 801 234 5678 ext 2", "0000000000000"):
        assert client.put("/admin/whatsapp", json={"number": bad}, headers=admin).status_code == 422
    assert client.get("/config").json()["whatsapp"] == "2348035550000"
    # A blank number turns the button off.
    assert client.put("/admin/whatsapp", json={"number": "  "}, headers=admin).json() == {"whatsapp": ""}
    assert client.get("/config").json()["whatsapp"] == ""


def test_categories_are_managed_in_the_console(client, admin):
    assert client.get("/admin/categories").status_code == 401
    product = {"name": "Pleated skirt", "category": "  ladies   wears ", "price_kobo": 1050000}
    made = client.post("/admin/products", json=product, headers=admin).json()
    assert made["category"] == "ladies wears"  # A product's new category joins the list.
    listed = {row["name"]: row for row in client.get("/admin/categories", headers=admin).json()}
    assert listed["ladies wears"]["products"] == 1

    added = client.post("/admin/categories", json={"name": "Skirts"}, headers=admin)
    assert added.status_code == 201 and added.json()["products"] == 0
    assert client.post("/admin/categories", json={"name": "skirts"}, headers=admin).status_code == 409
    # A product saved with another spelling takes the listed one.
    second = client.post("/admin/products", json={**product, "name": "Mini skirt", "category": "SKIRTS"}, headers=admin).json()
    assert second["category"] == "Skirts"

    # Renaming moves the products along; a name already in use is refused.
    old = listed["ladies wears"]["id"]
    assert client.put(f"/admin/categories/{old}", json={"name": "Skirts"}, headers=admin).status_code == 409
    renamed = client.put(f"/admin/categories/{old}", json={"name": "Ladies Wear"}, headers=admin)
    assert renamed.status_code == 200 and renamed.json() == {"id": old, "name": "Ladies Wear", "products": 1}
    shop = {row["name"]: row["category"] for row in client.get("/products").json()}
    assert shop["Pleated skirt"] == "Ladies Wear"

    # A category with products cannot be deleted; an empty one can.
    assert client.delete(f"/admin/categories/{old}", headers=admin).status_code == 409
    moved = client.put(f"/admin/products/{made['id']}", json={**product, "category": "Skirts"}, headers=admin)
    assert moved.json()["category"] == "Skirts"
    assert client.delete(f"/admin/categories/{old}", headers=admin).status_code == 204
    names = [row["name"] for row in client.get("/admin/categories", headers=admin).json()]
    assert "Ladies Wear" not in names and "Skirts" in names
    assert client.delete("/admin/categories/999999", headers=admin).status_code == 404


def test_a_product_can_be_deleted(client, admin):
    assert client.delete("/admin/products/1").status_code == 401
    made = client.post("/admin/products", json={"name": "Pleated skirt", "category": "Skirts", "price_kobo": 1050000}, headers=admin).json()
    assert client.delete(f"/admin/products/{made['id']}", headers=admin).status_code == 204
    assert client.delete(f"/admin/products/{made['id']}", headers=admin).status_code == 404
    assert made["id"] not in [row["id"] for row in client.get("/admin/products", headers=admin).json()]
    # With its only product gone, the category is empty and can be deleted too.
    skirts = [row for row in client.get("/admin/categories", headers=admin).json() if row["name"] == "Skirts"][0]
    assert skirts["products"] == 0

    # A product someone has ordered disappears from the shop and the console, but the order keeps it.
    product = client.get("/products").json()[0]
    order = client.post("/orders", json={**CUSTOMER, "items": [{"product_id": product["id"], "quantity": 1}]})
    assert order.status_code == 201
    before = client.get("/admin/summary", headers=admin).json()["products"]
    assert client.delete(f"/admin/products/{product['id']}", headers=admin).status_code == 204
    assert product["id"] not in [row["id"] for row in client.get("/products").json()]
    assert product["id"] not in [row["id"] for row in client.get("/admin/products", headers=admin).json()]
    assert client.get("/admin/summary", headers=admin).json()["products"] == before - 1
    kept = client.get("/admin/orders", headers=admin).json()[0]
    assert kept["items"][0]["name"] == product["name"]
    assert client.put(f"/admin/products/{product['id']}", json={"name": "x", "category": "y", "price_kobo": 100}, headers=admin).status_code == 404
    # It can no longer be ordered.
    again = client.post("/orders", json={**CUSTOMER, "items": [{"product_id": product["id"], "quantity": 1}]})
    assert again.status_code in (400, 404, 409, 422)
