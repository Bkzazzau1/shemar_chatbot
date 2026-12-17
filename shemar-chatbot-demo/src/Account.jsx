// Customer accounts: the sign-in / create-account page and, once signed in, the customer's
// orders, saved delivery details and password.
import { createContext, useContext, useEffect, useState } from "react";
import { api, formatNaira, optionsLabel } from "./api.js";

// { customer, token, signIn(result), signOut(), setCustomer(customer) }. Provided by the shop (App.jsx).
export const AccountContext = createContext({ customer: null, token: "", signIn: () => {}, signOut: () => {}, setCustomer: () => {} });

const input = "w-full rounded-lg border border-white/20 bg-black p-3 text-sm text-white outline-none placeholder:text-neutral-500 focus:border-[#D4AF37]";
const goldButton = "rounded-full bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-black transition hover:bg-[#F0D681] disabled:opacity-60";
const plainButton = "rounded-full border border-white/25 px-6 py-3 text-sm text-neutral-200 transition hover:border-[#D4AF37] hover:text-[#D4AF37]";
const panel = "rounded-2xl border border-[#D4AF37]/20 bg-[#111111] p-5";
const offline = "Could not reach the server. Check your connection and try again.";
const STATUS = {
  pending_payment: "Awaiting payment", paid: "Paid", processing: "Being prepared",
  shipped: "On its way", delivered: "Delivered", cancelled: "Cancelled",
};
const message = (error) => (error.status ? error.message : offline);

function Field({ label, ...props }) {
  return <label className="block text-xs text-neutral-400">{label}<input className={`mt-1 ${input}`} {...props} /></label>;
}

function SignedOut({ onTryChatbot }) {
  const account = useContext(AccountContext);
  const [mode, setMode] = useState("signin");  // signin, create, forgot or reset
  const [form, setForm] = useState({ name: "", email: "", password: "", code: "" });
  const [canReset, setCanReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => { api.config().then((value) => setCanReset(Boolean(value.password_reset))).catch(() => {}); }, []);
  const bind = (name) => ({ value: form[name], onChange: (e) => setForm((x) => ({ ...x, [name]: e.target.value })) });
  const go = (next) => { setMode(next); setError(""); setNotice(""); };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const email = form.email.trim();
    try {
      if (mode === "signin") account.signIn(await api.customerLogin(email, form.password));
      else if (mode === "create") account.signIn(await api.register({ name: form.name.trim(), email, password: form.password }));
      else if (mode === "forgot") {
        await api.forgotPassword(email);
        setMode("reset");
        setForm((x) => ({ ...x, password: "", code: "" }));
        setNotice("If there is an account with that email, we have sent it a 6-digit code. It works for 20 minutes.");
      } else account.signIn(await api.resetPassword({ email, code: form.code.trim(), new_password: form.password }));
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const titles = { signin: "Sign in", create: "Create your account", forgot: "Forgot your password?", reset: "Choose a new password" };
  return <div className="mx-auto max-w-md">
    <p className="text-sm font-semibold text-[#D4AF37]">Your account</p>
    <h2 className="mt-3 text-3xl font-black">{titles[mode]}</h2>
    <p className="mt-3 text-sm leading-6 text-neutral-400">
      {mode === "forgot" ? "Enter the email of your account and we will send you a code to set a new password."
        : mode === "reset" ? "Enter the code from the email and your new password."
          : "With an account your orders are kept in one place, your delivery details are filled in for you, and your wishlist follows you to any phone or computer."}
    </p>
    {["signin", "create"].includes(mode) && <div className="mt-6 flex rounded-full border border-[#D4AF37]/30 p-1" role="group" aria-label="Sign in or create an account">
      {[["signin", "Sign in"], ["create", "Create account"]].map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value} onClick={() => go(value)}
        className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition ${mode === value ? "bg-[#D4AF37] text-black" : "text-neutral-300"}`}>{label}</button>)}
    </div>}
    <form onSubmit={submit} className={`mt-6 space-y-4 ${panel}`}>
      {mode === "create" && <Field label="Full name" required minLength={2} maxLength={120} autoComplete="name" {...bind("name")} />}
      <Field label="Email" type="email" required maxLength={200} autoComplete="email" readOnly={mode === "reset"} {...bind("email")} />
      {mode === "reset" && <Field label="Code from the email" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" title="The 6-digit code" {...bind("code")} />}
      {mode !== "forgot" && <Field label={mode === "signin" ? "Password" : mode === "reset" ? "New password (at least 8 characters)" : "Password (at least 8 characters)"}
        type="password" required minLength={mode === "signin" ? 1 : 8} maxLength={200} autoComplete={mode === "signin" ? "current-password" : "new-password"} {...bind("password")} />}
      {notice && <p role="status" className="text-sm text-[#F4E5BD]">{notice}</p>}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <button type="submit" disabled={busy} className={`w-full ${goldButton}`}>
        {busy ? "One moment…" : mode === "signin" ? "Sign in" : mode === "create" ? "Create account" : mode === "forgot" ? "Send me a code" : "Set password and sign in"}
      </button>
      {mode === "signin" && (canReset
        ? <button type="button" onClick={() => go("forgot")} className="text-xs text-neutral-400 underline underline-offset-4 hover:text-[#D4AF37]">Forgot your password?</button>
        : <p className="text-xs text-neutral-500">Forgot your password? <button type="button" onClick={onTryChatbot} className="underline underline-offset-4 hover:text-[#D4AF37]">Chat with us</button> and we will help.</p>)}
      {["forgot", "reset"].includes(mode) && <button type="button" onClick={() => go("signin")} className="text-xs text-neutral-400 underline underline-offset-4 hover:text-[#D4AF37]">Back to sign in</button>}
    </form>
    <p className="mt-4 text-xs leading-5 text-neutral-500">You can still shop and track an order without an account.</p>
  </div>;
}

function SignedIn() {
  const { customer, token, signIn, signOut, setCustomer } = useContext(AccountContext);
  const [orders, setOrders] = useState(null);
  const [details, setDetails] = useState({ name: customer.name, phone: customer.phone || "", address: customer.address || "" });
  const [passwords, setPasswords] = useState({ current: "", next: "" });
  const [busy, setBusy] = useState("");
  const [said, setSaid] = useState({});  // What each form last reported: { details | password: [ok, text] }.
  useEffect(() => { api.myOrders(token).then(setOrders).catch((e) => { if (e.status === 401) signOut(); else setOrders([]); }); }, [token]);
  useEffect(() => { setDetails({ name: customer.name, phone: customer.phone || "", address: customer.address || "" }); }, [customer]);

  const run = async (name, action, done) => {
    setBusy(name); setSaid((x) => ({ ...x, [name]: null }));
    try { await action(); setSaid((x) => ({ ...x, [name]: [true, done] })); }
    catch (e) { if (e.status === 401) signOut(); else setSaid((x) => ({ ...x, [name]: [false, message(e)] })); }
    finally { setBusy(""); }
  };
  const report = (name) => said[name] && <p role={said[name][0] ? "status" : "alert"} className={`text-sm ${said[name][0] ? "text-[#F4E5BD]" : "text-red-300"}`}>{said[name][1]}</p>;

  return <div className="mx-auto max-w-5xl">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-[#D4AF37]">Your account</p>
        <h2 className="mt-3 text-3xl font-black">Hello, {customer.name.split(" ")[0]}</h2>
        <p className="mt-2 text-sm text-neutral-400">Signed in as {customer.email}</p>
      </div>
      <button type="button" onClick={signOut} className={plainButton}>Sign out</button>
    </div>

    <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <section className={panel} aria-label="Your orders">
        <h3 className="text-lg font-bold">Your orders</h3>
        {orders === null && <p className="mt-4 text-sm text-neutral-400">Loading your orders…</p>}
        {orders?.length === 0 && <>
          <p className="mt-4 text-sm leading-6 text-neutral-400">No orders yet. Orders you place while signed in appear here. For an order placed before you had an account, use <a className="text-[#D4AF37] underline" href="#track">Track order</a> with its reference.</p>
          <a href="#products" className={`mt-4 inline-block ${goldButton}`}>Browse the collection</a>
        </>}
        {orders?.length > 0 && <ul className="mt-2 divide-y divide-white/10">
          {orders.map((order) => <li key={order.reference} className="py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{order.reference}</p>
              <p className="text-xs text-neutral-500">{new Date(order.created_at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</p>
            </div>
            <p className={`mt-1 text-xs font-semibold uppercase tracking-[0.14em] ${order.status === "cancelled" ? "text-red-300" : "text-[#D4AF37]"}`}>{STATUS[order.status] || order.status}</p>
            <ul className="mt-2 space-y-1 text-sm text-neutral-300">
              {order.items.map((item, index) => <li key={index}>
                {item.quantity} × <a className="hover:text-[#D4AF37]" href={`#product-${item.product_id}`}>{item.name}</a>
                {(item.size || item.color) && <span className="text-neutral-500"> · {optionsLabel(item.size, item.color)}</span>}
              </li>)}
            </ul>
            <p className="mt-2 text-sm">{formatNaira(order.total_kobo)}{order.delivery_zone && <span className="text-neutral-500"> · delivery to {order.delivery_zone} included</span>}</p>
          </li>)}
        </ul>}
      </section>

      <div className="space-y-6">
        <form className={`space-y-4 ${panel}`} aria-label="Your details" onSubmit={(event) => {
          event.preventDefault();
          run("details", async () => setCustomer(await api.saveProfile(token, {
            name: details.name.trim(), phone: details.phone.trim() || null, address: details.address.trim() || null,
          })), "Saved.");
        }}>
          <h3 className="text-lg font-bold">Your details</h3>
          <p className="text-xs leading-5 text-neutral-500">Used to fill in the checkout for you.</p>
          <Field label="Full name" required minLength={2} maxLength={120} autoComplete="name" value={details.name} onChange={(e) => setDetails((x) => ({ ...x, name: e.target.value }))} />
          <Field label="Phone number" type="tel" autoComplete="tel" pattern="\+?[0-9 ()\-]{7,30}" title="Enter a phone number, for example 0801 234 5678" maxLength={30}
            value={details.phone} onChange={(e) => setDetails((x) => ({ ...x, phone: e.target.value }))} />
          <label className="block text-xs text-neutral-400">Delivery address
            <textarea className={`mt-1 ${input}`} rows={3} minLength={5} maxLength={500} autoComplete="street-address"
              value={details.address} onChange={(e) => setDetails((x) => ({ ...x, address: e.target.value }))} />
          </label>
          {report("details")}
          <button type="submit" disabled={busy === "details"} className={goldButton}>{busy === "details" ? "Saving…" : "Save details"}</button>
        </form>

        <form className={`space-y-4 ${panel}`} aria-label="Change password" onSubmit={(event) => {
          event.preventDefault();
          run("password", async () => { signIn(await api.customerPassword(token, passwords.current, passwords.next)); setPasswords({ current: "", next: "" }); },
            "Password changed. Other phones and computers have been signed out.");
        }}>
          <h3 className="text-lg font-bold">Change password</h3>
          <Field label="Current password" type="password" required autoComplete="current-password" maxLength={200} value={passwords.current} onChange={(e) => setPasswords((x) => ({ ...x, current: e.target.value }))} />
          <Field label="New password (at least 8 characters)" type="password" required minLength={8} maxLength={200} autoComplete="new-password" value={passwords.next} onChange={(e) => setPasswords((x) => ({ ...x, next: e.target.value }))} />
          {report("password")}
          <button type="submit" disabled={busy === "password"} className={goldButton}>{busy === "password" ? "Changing…" : "Change password"}</button>
        </form>
      </div>
    </div>
  </div>;
}

export default function Account({ onTryChatbot }) {
  const { customer } = useContext(AccountContext);
  return <section id="account" className="min-h-screen bg-[#080807] px-4 py-10 sm:px-6">
    {customer ? <SignedIn /> : <SignedOut onTryChatbot={onTryChatbot} />}
  </section>;
}
