// "Track my order": the customer enters the order reference and the email used at checkout.
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { api, formatNaira, optionsLabel } from "./api.js";
import { REVIEW_KEY, canReview } from "./Reviews.jsx";

const input = "w-full rounded-lg border border-white/20 bg-black p-3 text-sm text-white outline-none placeholder:text-neutral-500 focus:border-[#EDC58B]";
const goldButton = "rounded-full bg-[#EDC58B] px-6 py-3 text-sm font-semibold text-black transition hover:bg-[#F7E0AA] disabled:opacity-60";
const panel = "rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-5";
const offline = "Could not reach the server. Check your connection and try again.";
const STEPS = [
  ["pending_payment", "Order placed", "We have your order."],
  ["paid", "Payment received", "Your payment is confirmed."],  // Ticked from the order's payment record.
  ["processing", "Being prepared", "We are getting your order ready."],
  ["shipped", "On its way", "Your order has left the shop."],
  ["delivered", "Delivered", "Your order has arrived."],
];

function lastOrder() {
  try { return JSON.parse(localStorage.getItem("shemar_last_order") || "null"); } catch { return null; }
}

export default function Track({ onTryChatbot }) {
  // Starts with the order last placed in this browser, if there is one.
  const [form, setForm] = useState(() => ({ reference: lastOrder()?.reference || "", email: lastOrder()?.email || "" }));
  const [order, setOrder] = useState(null);
  const [payments, setPayments] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const find = async (reference, email) => {
    setBusy(true);
    setError("");
    try {
      setOrder(await api.getOrder(reference.trim().toUpperCase(), email.trim()));
    } catch (e) {
      setOrder(null);
      setError(e.status === 404 ? "We could not find an order with that reference and email. Check both and try again."
        : e.status === 429 ? "Too many tries. Please wait a few minutes and try again."
          : e.status ? e.message : offline);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    api.config().then((value) => setPayments(value.payments)).catch(() => {});
    if (form.reference && form.email) find(form.reference, form.email);
  }, []);

  const pay = async () => {
    setBusy(true);
    setError("");
    try {
      window.location.assign((await api.payOrder(order.reference, form.email.trim())).authorization_url);
    } catch (e) {
      setError(e.status ? e.message : offline);
      setBusy(false);
    }
  };

  const reached = order ? STEPS.findIndex(([status]) => status === order.status) : -1;
  const subtotal = order ? order.items.reduce((sum, item) => sum + item.unit_price_kobo * item.quantity, 0) : 0;

  return <section id="track" className="min-h-[calc(100vh-81px)] bg-[#070707] py-16 text-white">
    <div className="mx-auto max-w-3xl px-4">
      <a href="#products" className="mb-6 inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-[#EDC58B]">← Back to store</a>
      <p className="font-semibold uppercase tracking-wider text-[#EDC58B]">Shemar Collections</p>
      <h2 className="mt-3 text-3xl font-black">Track my order</h2>
      <p className="mt-3 text-sm leading-6 text-neutral-400">Enter the order reference you were given at checkout and the email you used.</p>

      <form onSubmit={(event) => { event.preventDefault(); find(form.reference, form.email); }}
        className={`mt-6 grid gap-4 sm:grid-cols-[1fr_1.3fr_auto] sm:items-end ${panel}`}>
        <label className="block text-xs text-neutral-400">
          Order reference
          <input className={`mt-1 uppercase ${input}`} required placeholder="SHM-XXXXXXXX" maxLength={20} autoCapitalize="characters"
            value={form.reference} onChange={(e) => setForm((x) => ({ ...x, reference: e.target.value }))} />
        </label>
        <label className="block text-xs text-neutral-400">
          Email
          <input className={`mt-1 ${input}`} required type="email" autoComplete="email" maxLength={200}
            value={form.email} onChange={(e) => setForm((x) => ({ ...x, email: e.target.value }))} />
        </label>
        <button type="submit" className={goldButton} disabled={busy}>{busy && !order ? "Looking…" : "Track order"}</button>
      </form>
      {error && <p className="mt-5 rounded-xl border border-red-400/40 bg-red-950/40 p-3 text-sm text-red-200" role="alert">{error}</p>}

      {order && <div className={`mt-6 ${panel}`} aria-label="Order status">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-2xl font-black">Order {order.reference}</h3>
          <p className="text-xs text-neutral-500">Placed {new Date(order.created_at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</p>
        </div>

        {order.status === "cancelled"
          ? <p className="mt-5 rounded-xl border border-red-400/40 bg-red-950/30 p-4 text-sm text-red-100">This order was cancelled. Chat with us if you think this is a mistake.</p>
          : <ol className="mt-6 space-y-0">
            {STEPS.map(([status, title, text], index) => {
              // Payment is ticked only when a payment was recorded, not just because the order moved on.
              const done = status === "paid" ? Boolean(order.paid_at) || order.status === "paid" : index <= reached;
              return <li key={status} className="relative flex gap-4 pb-6 last:pb-0" aria-current={index === reached ? "step" : undefined}>
                {index < STEPS.length - 1 && <span className={`absolute left-[13px] top-7 h-full w-px ${index < reached ? "bg-[#EDC58B]" : "bg-white/15"}`} aria-hidden="true" />}
                <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${done ? "border-[#EDC58B] bg-[#EDC58B] text-black" : "border-white/25 bg-[#111111]"}`}>
                  {done && <Check size={15} strokeWidth={3} />}
                </span>
                <div>
                  <p className={`text-sm font-semibold ${done ? "text-white" : "text-neutral-500"}`}>{title}{index === reached && <span className="ml-2 text-xs font-normal text-[#EDC58B]">Current status</span>}</p>
                  {done && <p className="text-xs leading-5 text-neutral-400">{text}</p>}
                </div>
              </li>;
            })}
          </ol>}

        {!["pending_payment", "cancelled"].includes(order.status) && !order.paid_at && order.status !== "paid" &&
          <p className="mt-5 text-xs text-neutral-400">Payment for this order has not been recorded yet.</p>}
        {order.status === "pending_payment" && <div className="mt-6 rounded-xl border border-[#EDC58B]/25 bg-[#EDC58B]/[0.06] p-4">
          <p className="text-sm text-[#F4E5BD]">
            {payments ? "This order has not been paid for yet." : "This order has not been paid for yet. The Shemar team will contact you to arrange payment."}
          </p>
          {payments && <button type="button" className={`mt-3 ${goldButton}`} disabled={busy} onClick={pay}>{busy ? "Opening payment…" : `Pay ${formatNaira(order.total_kobo)} now`}</button>}
        </div>}

        <ul className="mt-6 divide-y divide-white/10 border-t border-white/10 text-sm">
          {order.items.map((item, index) => <li key={index} className="flex justify-between gap-4 py-3">
            <span>{item.quantity} × {item.name}{(item.size || item.color) && <span className="text-neutral-400"> · {optionsLabel(item.size, item.color)}</span>}
              {canReview(order) && <a href={`#product-${item.product_id}`} className="ml-3 text-xs text-[#EDC58B] underline underline-offset-4"
                onClick={() => { try { sessionStorage.setItem(REVIEW_KEY, JSON.stringify({ reference: order.reference, email: form.email.trim(), product_id: item.product_id })); } catch { /* The form then starts empty. */ } }}>Review this piece</a>}
            </span>
            <span className="text-neutral-300">{formatNaira(item.unit_price_kobo * item.quantity)}</span>
          </li>)}
        </ul>
        <div className="space-y-2 border-t border-[#EDC58B]/20 pt-4 text-sm text-neutral-300">
          {(order.delivery_zone || order.discount_kobo > 0) && <div className="flex justify-between"><span>Items</span><span>{formatNaira(subtotal)}</span></div>}
          {order.discount_kobo > 0 && <div className="flex justify-between text-[#F7E0AA]"><span>Discount ({order.discount_code})</span><span>−{formatNaira(order.discount_kobo)}</span></div>}
          {order.delivery_zone && <>
            <div className="flex justify-between"><span>Delivery to {order.delivery_zone}</span><span>{order.delivery_fee_kobo ? formatNaira(order.delivery_fee_kobo) : "Free"}</span></div>
          </>}
          <div className="flex items-center justify-between">
            <span>Total</span><span className="text-2xl font-black text-[#EDC58B]">{formatNaira(order.total_kobo)}</span>
          </div>
          {!order.delivery_zone && <p className="text-xs text-neutral-500">Delivery is not included in this total.</p>}
        </div>
      </div>}

      <p className="mt-6 text-sm text-neutral-400">
        Need help with an order? <button type="button" onClick={onTryChatbot} className="text-[#EDC58B] underline underline-offset-4">Chat with us</button>
      </p>
    </div>
  </section>;
}
