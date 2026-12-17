# Shemar Collections

The Shemar Collections shop and its customer-service chatbot, live at https://shemar.store.

| Part | Folder | Runs at |
|---|---|---|
| Website (React, Vite) | `shemar-chatbot-demo/` | https://shemar.store |
| Admin console (the same website build) | `shemar-chatbot-demo/` | https://console.shemar.store |
| API (Python, FastAPI, PostgreSQL) | `backend/` | https://api.shemar.store |

Both run on one VPS behind nginx. Nothing is deployed from GitHub.

## What the API does

- **Chatbot data.** FAQs, conversations, feedback and requests for human support are stored in PostgreSQL. The website matches a question against the FAQs with keyword scoring (`src/chatEngine.js`) and sends the result to `POST /chat`, which stores the exchange.
- **AI answers.** When `SHEMAR_GEMINI_API_KEY` is set, `POST /chat` asks Google's Gemini model for the reply, using the FAQs and catalogue as its source. The key stays on the server. If Gemini fails, the customer gets the prepared FAQ answer.
- **Products and orders.** The catalogue is served from the database. `POST /orders` creates an order priced from the database, never from the browser.
- **Payments.** With `SHEMAR_PAYSTACK_SECRET_KEY` set, `POST /orders/{reference}/pay` starts a Paystack payment, and the webhook at `POST /payments/paystack/webhook` marks the order paid after checking Paystack's signature, the amount and the currency.
- **Order alerts.** With the `SHEMAR_SMTP_*` settings and `SHEMAR_ORDER_ALERT_TO` filled in, the shop gets an email when an order is placed and when it is paid. Check the settings with `python -m app.cli test-email`.
- **Product photos.** `POST /admin/uploads` takes a PNG, JPEG or WebP (checked by its first bytes, 8 MB limit), saves it under `SHEMAR_UPLOADS_DIR` with a random name and returns its address under `SHEMAR_MEDIA_URL`. The admin page shrinks the photo to 1400 px first. A photo with a transparent background is saved with `#cutout` on its address and shown whole instead of faded at the edges.
- **Administration.** `/admin/*` needs a sign-in token. The admin console at https://console.shemar.store manages FAQs, products, delivery areas, orders and support requests. It is the website build served on a second address: on a `console.` host the site shows only the admin. For local work the admin is at `#admin`.

The website falls back to its built-in FAQs and catalogue if the API cannot be reached.

- **Order tracking.** The page at https://shemar.store/#track takes the order reference and the email used at checkout and shows the order's status, items and total. A wrong email gets the same reply as a wrong reference.
- **Checkout.** The cart page at https://shemar.store/#checkout places the order. With Paystack on, it sends the customer to Paystack to pay and checks the payment when they return (`?reference=...`). With Paystack off, the order is saved as awaiting payment and the shop arranges payment with the customer. Delivery areas and their fees are set in the admin page's Delivery tab: the customer picks an area at checkout and its fee is added to the order total on the server. With no areas set, delivery is left out of the total.

## Run locally

API (Python 3.12):

```bash
cd backend
python -m venv .venv
.venv/Scripts/pip install -r requirements-dev.txt    # .venv/bin/pip on Linux and macOS
cp .env.example .env                                 # set SHEMAR_JWT_SECRET; use sqlite:///./shemar-dev.db for the database
.venv/Scripts/python -m app.cli set-admin admin
.venv/Scripts/uvicorn app.main:app --port 8040
```

Website:

```bash
cd shemar-chatbot-demo
npm ci
echo VITE_SHEMAR_API_URL=http://localhost:8040 > .env.local
npm run dev
```

## Tests

```bash
cd backend && .venv/Scripts/python -m pytest      # API
cd shemar-chatbot-demo && npm test                # chatbot matching
```

## Deploy to the VPS

- **Website:** `npm run build`, then replace `/var/www/shemar-site` with the contents of `dist/` (owner `nginx:nginx`).
- **API:** copy `backend/app` and `backend/requirements.txt` to `/opt/shemar/backend`, run `.venv/bin/pip install -r requirements.txt` if the requirements changed, then `systemctl restart shemar-api`.
- **Settings:** `/opt/shemar/backend/.env` (see `backend/.env.example`). Restart the service after a change.
- **Server files:** `backend/deploy/shemar-api.service` and `backend/deploy/nginx-shemar.conf`.
- **Paystack webhook URL:** `https://api.shemar.store/payments/paystack/webhook`.

New tables are created when the service starts. A new column on an existing table is added at startup if it is listed in `ADDED_COLUMNS` in `backend/app/main.py`; there is no migration tool beyond that.
