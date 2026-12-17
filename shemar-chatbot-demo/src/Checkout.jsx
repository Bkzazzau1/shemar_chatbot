import { Minus, Plus, Trash2 } from "lucide-react";
import { useContext, useEffect, useState } from "react";
import { AccountContext } from "./Account.jsx";
import { api, cartLine, formatNaira, optionsLabel, stockLeft } from "./api.js";

const ORDER_KEY = "shemar_last_order";
const input = "w-full rounded-lg border border-white/20 bg-black p-3 text-sm text-white outline-none placeholder:text-neutral-500 focus:border-[#D4AF37]";
const goldButton = "rounded-full bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-black transition hover:bg-[#F0D681] disabled:opacity-60";
const panel = "rounded-2xl border border-[#D4AF37]/20 bg-[#111111] p-5";
const offline = "Could not reach the server. Check your connection and try again.";
const STATUS_TEXT = {
  pending_payment: "Awaiting payment", paid: "Paid", processing: "Being prepared",
  shipped: "On its way", delivered: "Delivered", cancelled: "Cancelled",
};

function readOrder() {
  try { return JSON.parse(localStorage.getItem(ORDER_KEY) || "null"); } catch { return null; }
}

// The customer's latest order: shown after ordering, and again if they come back before paying.
function OrderPanel({ order, payments, paymentFailed, busy, onPay, onDismiss }) {
  const pending = order.status === "pending_payment";
  return <div className={panel} aria-label="Your order">
    <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
      {order.status === "paid" ? "Payment received" : "Order placed"}
    </p>
    <h3 className="mt-2 text-2xl font-black">Order {order.reference}</h3>
    <p className="mt-2 text-sm text-neutral-300">
      {formatNaira(order.total_kobo)} · {STATUS_TEXT[order.status] || order.status}
    </p>
    {order.discount_code && <p className="mt-1 text-xs text-neutral-400">
      Includes discount code {order.discount_code}: {formatNaira(order.discount_kobo)} off
    </p>}
    {order.delivery_zone && <p className="mt-1 text-xs text-neutral-400">
      Includes delivery to {order.delivery_zone}: {order.delivery_fee_kobo ? formatNaira(order.delivery_fee_kobo) : "free"}
    </p>}
    <p className="mt-3 text-sm leading-6 text-neutral-400">
      {order.status === "paid" && "Thank you! We have received your payment and will contact you about delivery."}
      {pending && payments && (paymentFailed
        ? "The payment was not completed, so you have not been charged for this order. You can try again."
        : "Your order is saved. Pay now to confirm it.")}
      {pending && payments === false && `Thank you! The Shemar team will contact you on ${order.phone} to arrange payment${order.delivery_zone ? "" : " and delivery"}.`}
      {!pending && order.status !== "paid" && "Thank you for shopping with Shemar Collections."}
    </p>
    <p className="mt-2 text-xs text-neutral-500">Keep the order reference; quote it if you contact us.</p>
    <div className="mt-4 flex flex-wrap gap-3">
      {pending && payments && <button type="button" className={goldButton} disabled={busy} onClick={onPay}>
        {busy ? "Opening payment…" : paymentFailed ? "Try payment again" : "Pay now"}
      </button>}
      <a href="#track" className="rounded-full border border-white/25 px-6 py-3 text-sm">Track this order</a>
      <a href="#products" className="rounded-full border border-white/25 px-6 py-3 text-sm">Continue shopping</a>
      {!pending && <button type="button" className="text-sm text-neutral-400 underline" onClick={onDismiss}>Hide this order</button>}
    </div>
  </div>;
}

export default function Checkout({ products, cart, setQuantity, clearCart, paymentReference, onPaymentChecked }) {
  const [order, setOrder] = useState(readOrder);
  const [payments, setPayments] = useState(null);
  // Delivery areas and their fees, set by the shop. Empty means delivery is arranged after ordering.
  const [zones, setZones] = useState(null);
  const [zoneId, setZoneId] = useState("");
  const [checking, setChecking] = useState(Boolean(paymentReference));
  const [paymentFailed, setPaymentFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ customer_name: "", email: "", phone: "", address: "", note: "" });
  const account = useContext(AccountContext);
  const [code, setCode] = useState(null);  // The discount code applied: { code, kind, value, min_subtotal_kobo }.
  const [codeText, setCodeText] = useState("");
  const [codeError, setCodeError] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  // A signed-in customer's saved details fill the boxes they have not typed in.
  useEffect(() => {
    const c = account.customer;
    if (c) setForm((x) => ({ ...x, customer_name: x.customer_name || c.name, email: x.email || c.email, phone: x.phone || c.phone || "", address: x.address || c.address || "" }));
  }, [account.customer]);

  const saveOrder = (value) => {
    try {
      if (value) localStorage.setItem(ORDER_KEY, JSON.stringify(value));
      else localStorage.removeItem(ORDER_KEY);
    } catch { /* The order is still shown until the page is reloaded. */ }
    setOrder(value);
  };

  useEffect(() => {
    api.config().then((value) => setPayments(value.payments)).catch(() => setPayments(false));
    api.deliveryZones().then(setZones).catch(() => setZones([]));
  }, []);

  // Back from the payment page: ask the server whether the payment went through.
  useEffect(() => {
    if (!paymentReference) return;
    api.verifyPayment(paymentReference)
      .then((result) => {
        const saved = readOrder();
        const paid = result.order_status !== "pending_payment";
        if (saved?.reference === result.order_reference) {
          saveOrder({ ...saved, status: result.order_status });
          setPaymentFailed(!paid);
        } else {
          // The order was placed in another browser, so its details are not saved here.
          setNotice(paid
            ? `Payment received for order ${result.order_reference}. Thank you!`
            : `The payment for order ${result.order_reference} was not completed, so you have not been charged.`);
        }
      })
      .catch((e) => setError(e.status === 404 ? "We could not find that payment." : offline))
      .finally(() => { setChecking(false); onPaymentChecked(); });
  }, [paymentReference]);

  // An order from an earlier visit may have been paid or updated since.
  useEffect(() => {
    const saved = readOrder();
    if (paymentReference || !saved) return;
    api.getOrder(saved.reference, saved.email)
      .then((fresh) => saveOrder({ ...saved, status: fresh.status }))
      .catch(() => {});
  }, []);

  const lines = Object.entries(cart)
    .map(([key, quantity]) => {
      const { id, size, color } = cartLine(key);
      const product = products.find((p) => String(p.id) === id);
      // The piece must be bought in one of the sizes and colours it comes in now.
      const fits = (offered, chosen) => (offered?.length ? offered.includes(chosen) : !chosen);
      const left = product ? stockLeft(product, size, color) : null;
      return { key, product, quantity, size, color, left, stale: product && !(fits(product.sizes, size) && fits(product.colors, color)) };
    })
    .filter((line) => line.product);
  const subtotal = lines.reduce((sum, { product, quantity }) => sum + product.price_kobo * quantity, 0);
  const zone = zones?.find((z) => String(z.id) === zoneId);
  // What the applied code takes off the items, worked out the way the server does. A code that
  // stops fitting the cart (too small an order) stays shown with the reason and takes nothing off.
  let discount = 0;
  let codeProblem = "";
  if (code) {
    if (subtotal < code.min_subtotal_kobo) codeProblem = `${code.code} is for orders of ${formatNaira(code.min_subtotal_kobo)} or more before delivery.`;
    else if (code.kind === "fixed" && code.value >= subtotal) codeProblem = `${code.code} is for orders above ${formatNaira(code.value)} before delivery.`;
    else discount = code.kind === "percent" ? Math.floor(subtotal * code.value / 100) : code.value;
  }
  const total = subtotal - discount + (zone ? zone.fee_kobo : 0);
  const applyCode = async () => {
    if (!codeText.trim() || codeBusy) return;
    setCodeBusy(true); setCodeError("");
    try {
      const found = await api.checkDiscount(codeText.trim(), subtotal);
      setCode(found); setCodeText("");
    } catch (e) {
      setCodeError(e.status ? e.message : offline);
    } finally {
      setCodeBusy(false);
    }
  };
  const unavailable = lines.filter(({ product, stale, left, quantity }) => product.in_stock === false || stale || (left !== null && quantity > left));

  const pay = async (target) => {
    setBusy(true);
    setError("");
    try {
      const started = await api.payOrder(target.reference, target.email);
      window.location.assign(started.authorization_url);
    } catch (e) {
      setError(e.status ? e.message : offline);
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const placed = await api.createOrder({
        customer_name: form.customer_name.trim(), email: form.email.trim(), phone: form.phone.trim(),
        address: form.address.trim(), note: form.note.trim() || null,
        delivery_zone_id: zone ? zone.id : null,
        discount_code: code && discount > 0 ? code.code : null,
        items: lines.map(({ product, quantity, size, color }) => ({ product_id: product.id, quantity, size, color })),
      }, account.token || undefined);
      // First order with an account: keep the phone and address for next time.
      if (account.customer && (!account.customer.phone || !account.customer.address)) {
        api.saveProfile(account.token, {
          name: account.customer.name, phone: account.customer.phone || form.phone.trim(), address: account.customer.address || form.address.trim(),
        }).then(account.setCustomer).catch(() => {});
      }
      const saved = { reference: placed.reference, email: form.email.trim(), phone: form.phone.trim(),
        total_kobo: placed.total_kobo, status: placed.status,
        delivery_zone: placed.delivery_zone, delivery_fee_kobo: placed.delivery_fee_kobo,
        discount_code: placed.discount_code, discount_kobo: placed.discount_kobo };
      setCode(null);
      saveOrder(saved);
      setPaymentFailed(false);
      clearCart();
      window.scrollTo(0, 0);
      if (payments) await pay(saved);
      else setBusy(false);
    } catch (e) {
      setError(e.status ? e.message : offline);
      setBusy(false);
    }
  };

  const field = (name, label, props = {}) => <label className="block text-xs text-neutral-400">
    {label}
    <input className={`mt-1 ${input}`} value={form[name]} required
      onChange={(e) => setForm((x) => ({ ...x, [name]: e.target.value }))} {...props} />
  </label>;

  return <section id="checkout" className="min-h-[calc(100vh-81px)] bg-[#070707] py-16 text-white">
    <div className="mx-auto max-w-5xl px-4">
      <a href="#products" className="mb-6 inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-[#D4AF37]">← Back to store</a>
      <p className="font-semibold uppercase tracking-wider text-[#D4AF37]">Shemar Collections</p>
      <h2 className="mt-3 text-3xl font-black">Your cart</h2>

      {checking && <p className="mt-6 text-sm text-neutral-300" role="status">Checking your payment…</p>}
      {error && <p className="mt-6 rounded-xl border border-red-400/40 bg-red-950/40 p-3 text-sm text-red-200" role="alert">{error}</p>}
      {notice && <p className="mt-6 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3 text-sm text-[#F4E5BD]" role="status">{notice}</p>}
      {order && !checking && <div className="mt-6">
        <OrderPanel order={order} payments={payments} paymentFailed={paymentFailed} busy={busy}
          onPay={() => pay(order)} onDismiss={() => saveOrder(null)} />
      </div>}

      {!lines.length && !order && !checking && !notice && <div className="mt-8">
        <p className="text-sm text-neutral-400">Your cart is empty.</p>
        <a href="#products" className={`mt-4 inline-block ${goldButton}`}>Browse the collection</a>
      </div>}

      {lines.length > 0 && <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className={panel}>
          <h3 className="text-lg font-bold">Items</h3>
          <ul className="mt-4 divide-y divide-white/10">
            {lines.map(({ key, product, quantity, size, color, stale, left }) => <li key={key} className="flex items-center gap-3 py-4">
              {product.image
                ? <img src={product.image} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                : <div className="h-16 w-16 shrink-0 rounded-xl bg-[#D4AF37]/10" />}
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{product.name}</p>
                {(size || color) && <p className="text-xs text-neutral-400">{optionsLabel(size, color)}</p>}
                <p className="text-sm text-[#F1D37E]">{formatNaira(product.price_kobo)}</p>
                {stale && <p className="text-xs text-red-300">
                  {size || color ? "This size or colour is no longer offered." : "This piece now comes in sizes or colours."} Remove it and <a className="underline" href={`#product-${product.id}`}>choose again</a>.
                </p>}
                {product.in_stock === false && <p className="text-xs text-red-300">Out of stock. Remove it to continue.</p>}
                {product.in_stock !== false && !stale && left !== null && quantity > left && <p className="text-xs text-red-300">
                  {left === 0 ? "Sold out. Remove it to continue." : `Only ${left} left. Reduce the quantity to continue.`}
                </p>}
              </div>
              <div className="flex items-center gap-1">
                <button type="button" aria-label={`One less ${product.name}`} className="rounded-lg border border-white/20 p-2"
                  onClick={() => setQuantity(key, quantity - 1)}><Minus size={14} /></button>
                <span className="w-7 text-center text-sm" aria-label={`Quantity of ${product.name}`}>{quantity}</span>
                <button type="button" aria-label={`One more ${product.name}`} className="rounded-lg border border-white/20 p-2 disabled:opacity-40"
                  disabled={quantity >= Math.min(20, left ?? 20)} onClick={() => setQuantity(key, quantity + 1)}><Plus size={14} /></button>
                <button type="button" aria-label={`Remove ${product.name}`} className="ml-1 rounded-lg p-2 text-neutral-400 hover:text-red-300"
                  onClick={() => setQuantity(key, 0)}><Trash2 size={16} /></button>
              </div>
            </li>)}
          </ul>
          <div className="mt-4 border-t border-[#D4AF37]/20 pt-4" aria-label="Discount code">
            {code
              ? <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-neutral-300">Code <strong className="text-[#D4AF37]">{code.code}</strong> {code.kind === "percent" ? `· ${code.value}% off the items` : `· ${formatNaira(code.value)} off`}</span>
                <button type="button" className="text-xs text-neutral-400 underline hover:text-red-300" onClick={() => { setCode(null); setCodeError(""); }}>Remove code</button>
              </div>
              : <div className="flex gap-2">
                <input aria-label="Discount code" placeholder="Discount code" maxLength={30} autoCapitalize="characters" autoComplete="off" value={codeText}
                  onChange={(e) => { setCodeText(e.target.value); setCodeError(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCode(); } }} className={`uppercase ${input}`} />
                <button type="button" onClick={applyCode} disabled={codeBusy || !codeText.trim()} className="shrink-0 rounded-lg border border-[#D4AF37]/50 px-4 text-sm font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37]/10 disabled:opacity-50">{codeBusy ? "Checking…" : "Apply"}</button>
              </div>}
            {(codeError || codeProblem) && <p role="alert" className="mt-2 text-xs text-red-300">{codeError || codeProblem}</p>}
          </div>
          <div className="mt-4 space-y-2 border-t border-[#D4AF37]/20 pt-4">
            {(zones?.length > 0 || discount > 0) && <div className="flex items-center justify-between text-sm text-neutral-300">
              <span>Items</span><span>{formatNaira(subtotal)}</span>
            </div>}
            {discount > 0 && <div className="flex items-center justify-between text-sm text-[#F0D681]">
              <span>Discount ({code.code})</span><span>−{formatNaira(discount)}</span>
            </div>}
            {zones?.length > 0 && <>
              <div className="flex items-center justify-between text-sm text-neutral-300">
                <span>Delivery{zone ? ` to ${zone.name}` : ""}</span>
                <span>{zone ? (zone.fee_kobo ? formatNaira(zone.fee_kobo) : "Free") : "Choose your area"}</span>
              </div>
            </>}
            <div className="flex items-center justify-between">
              <span className="text-sm text-neutral-300">Total</span>
              <span className="text-2xl font-black text-[#D4AF37]">{formatNaira(total)}</span>
            </div>
          </div>
          {zones?.length === 0 && <p className="mt-2 text-xs leading-5 text-neutral-500">Delivery is not included. The fee depends on your location and the Shemar team will confirm it with you.</p>}
        </div>

        <form onSubmit={submit} className={`${panel} space-y-4`}>
          <h3 className="text-lg font-bold">Delivery details</h3>
          <p className="text-xs leading-5 text-neutral-400">
            {account.customer
              ? <>Signed in as {account.customer.email}. This order will be kept in <a className="text-[#D4AF37] underline" href="#account">your account</a>.</>
              : <><a className="text-[#D4AF37] underline" href="#account">Sign in or create an account</a> to keep your orders in one place. You can also order without one.</>}
          </p>
          {field("customer_name", "Full name", { autoComplete: "name", minLength: 2, maxLength: 120 })}
          {field("phone", "Phone number", { type: "tel", autoComplete: "tel", pattern: "\\+?[0-9 ()\\-]{7,30}", title: "Enter a phone number, for example 0801 234 5678", maxLength: 30 })}
          {field("email", "Email", { type: "email", autoComplete: "email", maxLength: 200 })}
          {zones?.length > 0 && <label className="block text-xs text-neutral-400">
            Delivery area
            <select className={`mt-1 ${input}`} required value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
              <option value="">Choose your delivery area</option>
              {zones.map((z) => <option key={z.id} value={z.id}>{z.name} · {z.fee_kobo ? formatNaira(z.fee_kobo) : "Free"}</option>)}
            </select>
          </label>}
          <label className="block text-xs text-neutral-400">
            Delivery address
            <textarea className={`mt-1 ${input}`} rows={3} required minLength={5} maxLength={500} autoComplete="street-address"
              value={form.address} onChange={(e) => setForm((x) => ({ ...x, address: e.target.value }))} />
          </label>
          <label className="block text-xs text-neutral-400">
            Note for the shop (optional)
            <textarea className={`mt-1 ${input}`} rows={2} maxLength={500} placeholder="Size, colour or delivery instructions"
              value={form.note} onChange={(e) => setForm((x) => ({ ...x, note: e.target.value }))} />
          </label>
          <button type="submit" className={`w-full ${goldButton}`} disabled={busy || payments === null || zones === null || unavailable.length > 0}>
            {busy ? "Placing your order…" : payments ? `Place order and pay ${formatNaira(total)}` : "Place order"}
          </button>
          <p className="text-xs leading-5 text-neutral-500">
            {payments
              ? "You will pay securely on Paystack's page. We never see your card details."
              : `No payment is taken now. The Shemar team will contact you to arrange payment${zones?.length ? "" : " and delivery"}.`}
          </p>
        </form>
      </div>}
    </div>
  </section>;
}
