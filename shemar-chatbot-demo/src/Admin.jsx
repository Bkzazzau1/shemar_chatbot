import { useCallback, useEffect, useState } from "react";
import { api, formatNaira, optionsLabel, preparePhoto } from "./api.js";

const TOKEN_KEY = "shemar_admin_token";
const input = "rounded-lg border border-white/20 bg-black p-2 text-sm text-white";
const goldButton = "rounded-lg bg-[#EDC58B] px-4 py-2 text-sm font-semibold text-black disabled:opacity-60";
const plainButton = "rounded-lg border border-white/20 px-4 py-2 text-sm";
const card = "rounded-2xl border border-white/15 bg-[#111111] p-4 text-sm";
const ORDER_STATUSES = {
  pending_payment: "Awaiting payment", paid: "Paid", processing: "Processing",
  shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled",
};
const VIEWS = {
  FAQs: "faqs", Conversations: "conversations", Feedback: "feedback",
  "Support requests": "escalations", Products: "products", Categories: "categories", Delivery: "delivery-zones", Orders: "orders", Discounts: "discounts", Reviews: "reviews", Customers: "customers",
};
const MIN_SPIN_PHOTOS = 4;
const MAX_SPIN_PHOTOS = 72;
// "S, M , L" -> ["S", "M", "L"], without blanks or repeats.
const listOf = (text) => text.split(",").map((x) => x.trim()).filter((x, index, all) => x && all.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === index);
const MAX_GALLERY_PHOTOS = 8;
// Every size and colour a piece is sold in, as [stock key, label]. One row for a piece with neither.
const variantsOf = (sizes, colors) => (sizes.length ? sizes : [""]).flatMap((size) => (colors.length ? colors : [""]).map((color) =>
  [`${size}|${color}`, [size, color].filter(Boolean).join(" · ") || "This piece"]));
const emptyFaq = { intent: "", keywords: "", answer: "" };
const emptyZone = { name: "", fee: "" };
const emptyDiscount = { code: "", kind: "percent", value: "", minimum: "", max_uses: "", expires: "", active: true };
const nairaIn = (text) => Number(String(text).replace(/[₦,\s]/g, ""));
const emptyProduct = { name: "", category: "", price: "", description: "", image: "", image_back: "", spin_images: [], sizes: "", colors: "", stock: {}, gallery: [], in_stock: true, active: true };

function Login({ onToken }) {
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onToken((await api.login(form.username, form.password)).token);
    } catch (e) {
      setError(e.status ? e.message : "Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  return <form onSubmit={submit} className="mt-8 grid max-w-sm gap-3 rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-5">
    <h3 className="text-lg font-bold">Sign in</h3>
    <input className={input} placeholder="Username" aria-label="Username" autoComplete="username"
      value={form.username} onChange={(e) => setForm((x) => ({ ...x, username: e.target.value }))} />
    <input className={input} placeholder="Password" aria-label="Password" type="password" autoComplete="current-password"
      value={form.password} onChange={(e) => setForm((x) => ({ ...x, password: e.target.value }))} />
    <button type="submit" disabled={busy || !form.username || !form.password} className={goldButton}>
      {busy ? "Signing in…" : "Sign in"}
    </button>
    {error && <p className="text-xs text-red-300" role="alert">{error}</p>}
  </form>;
}

function PasswordForm({ token, onDone }) {
  const [form, setForm] = useState({ current: "", next: "" });
  const [message, setMessage] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    if (form.next.length < 10) { setMessage("The new password needs at least 10 characters."); return; }
    try {
      await api.changePassword(token, form.current, form.next);
      onDone();
    } catch (e) {
      setMessage(e.status ? e.message : "Could not reach the server.");
    }
  };
  return <form onSubmit={submit} className="mt-5 grid max-w-xl gap-3 rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-4 sm:grid-cols-[1fr_1fr_auto]">
    <input className={input} type="password" placeholder="Current password" aria-label="Current password" autoComplete="current-password"
      value={form.current} onChange={(e) => setForm((x) => ({ ...x, current: e.target.value }))} />
    <input className={input} type="password" placeholder="New password" aria-label="New password" autoComplete="new-password"
      value={form.next} onChange={(e) => setForm((x) => ({ ...x, next: e.target.value }))} />
    <button type="submit" className={goldButton}>Change</button>
    {message && <p className="text-xs text-red-300 sm:col-span-3" role="alert">{message}</p>}
  </form>;
}

// The number behind the "Order on WhatsApp" button on every product page.
function WhatsAppForm({ token, onDone }) {
  const [number, setNumber] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { api.config().then((value) => setNumber(value.whatsapp ? `+${value.whatsapp}` : "")).catch(() => {}); }, []);
  const submit = async (event) => {
    event.preventDefault();
    try {
      const saved = await api.setWhatsApp(token, number);
      onDone(saved.whatsapp ? `WhatsApp number saved: +${saved.whatsapp}. Product pages now show the Order on WhatsApp button.` : "WhatsApp number removed. The Order on WhatsApp button is hidden.");
    } catch (e) {
      setMessage(e.status === 422 ? "Enter the full number with its country code, for example +234 801 234 5678." : e.status ? e.message : "Could not reach the server.");
    }
  };
  return <form onSubmit={submit} className="mt-5 grid max-w-xl gap-3 rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-4 sm:grid-cols-[1fr_auto]">
    <p className="text-xs leading-5 text-neutral-400 sm:col-span-2">Customers who press “Order on WhatsApp” on a product page are sent to a chat with this number. Leave it empty to hide the button.</p>
    <input className={input} type="tel" placeholder="+234 801 234 5678" aria-label="WhatsApp number" autoComplete="off" maxLength={40}
      value={number} onChange={(e) => { setNumber(e.target.value); setMessage(""); }} />
    <button type="submit" className={goldButton}>Save number</button>
    {message && <p className="text-xs text-red-300 sm:col-span-2" role="alert">{message}</p>}
  </form>;
}

export default function Admin({ onFaqsChanged, onProductsChanged, shopUrl = "#home" }) {
  const [token, setToken] = useState(() => {
    try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
  });
  const [view, setView] = useState("FAQs");
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null);
  const [faqForm, setFaqForm] = useState(emptyFaq);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [zoneForm, setZoneForm] = useState(emptyZone);
  const [categoryName, setCategoryName] = useState("");
  // The managed list of categories, for the picker on the Products page.
  const [categoryList, setCategoryList] = useState([]);
  const [discountForm, setDiscountForm] = useState(emptyDiscount);
  const [showPassword, setShowPassword] = useState(false);
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [spinProgress, setSpinProgress] = useState("");
  // Categories typed in this visit that no saved product uses yet, and the box for typing a new one.
  const [extraCategories, setExtraCategories] = useState([]);
  const [newCategory, setNewCategory] = useState(null);

  const saveToken = (value) => {
    try {
      if (value) sessionStorage.setItem(TOKEN_KEY, value);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch { /* Sign-in then lasts only until the page is reloaded. */ }
    setToken(value);
  };
  const clearForms = () => { setEditing(null); setNewCategory(null); setCategoryName(""); setFaqForm(emptyFaq); setProductForm(emptyProduct); setZoneForm(emptyZone); setDiscountForm(emptyDiscount); };

  // Runs an admin request; an expired or rejected sign-in returns to the sign-in form.
  const run = useCallback(async (action) => {
    setError("");
    try {
      return await action();
    } catch (e) {
      if (e.status === 401) {
        saveToken("");
        setError("Your sign-in has expired. Please sign in again.");
      } else {
        setError(e.status ? e.message : "Could not reach the server. Check your connection and try again.");
      }
      return undefined;
    }
  }, []);

  const load = useCallback(async () => {
    if (!token) return;
    const [counts, list] = await Promise.all([
      run(() => api.adminGet(token, "summary")),
      run(() => (VIEWS[view] === "faqs" ? api.faqs()
        : VIEWS[view] === "delivery-zones" ? api.deliveryZones() : api.adminGet(token, VIEWS[view]))),
    ]);
    if (counts) setSummary(counts);
    if (list) setRows({ view, list });
    if (view === "Products" || view === "Categories") {
      const listed = view === "Categories" ? list : await run(() => api.adminGet(token, "categories"));
      if (listed) { setCategoryList(listed.map((row) => row.name)); setExtraCategories([]); }
    }
  }, [token, view, run]);

  useEffect(() => { clearForms(); load(); }, [load]);

  const intro = <>
    <a href={shopUrl} className="mb-6 inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-[#EDC58B]">← Back to store</a>
    <p className="font-semibold uppercase tracking-wider text-[#EDC58B]">Shemar Collections</p>
    <h2 className="mt-3 text-3xl font-black">Shop administration</h2>
  </>;

  if (!token) {
    return <section id="admin" className="min-h-[calc(100vh-81px)] bg-[#070707] py-16 text-white">
      <div className="mx-auto max-w-7xl px-4">
        {intro}
        <p className="mt-3 max-w-2xl text-sm leading-7 text-neutral-400">Sign in to manage answers, products, orders and customer conversations.</p>
        {error && <p className="mt-4 text-sm text-red-300" role="alert">{error}</p>}
        <Login onToken={(value) => { setError(""); saveToken(value); }} />
      </div>
    </section>;
  }

  const submitFaq = async (event) => {
    event.preventDefault();
    const body = {
      intent: faqForm.intent.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""),
      keywords: faqForm.keywords.split(",").map((v) => v.trim().toLowerCase()).filter(Boolean),
      answer: faqForm.answer.trim(),
    };
    if (!body.intent || !body.keywords.length || !body.answer) { setError("Complete all fields."); return; }
    if (await run(() => api.saveFaq(token, editing, body))) { clearForms(); await load(); onFaqsChanged(); }
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    const naira = Number(String(productForm.price).replace(/[₦,\s]/g, ""));
    if (uploading) { setError("Wait for the photos to finish uploading, then save."); return; }
    if (newCategory !== null && newCategory.trim()) { setError("Press Add next to the new category first, or cancel it."); return; }
    if (!productForm.name.trim() || !productForm.category.trim() || !(naira > 0)) {
      setError("Enter a name, choose a category and enter a price in naira."); return;
    }
    if (productForm.spin_images.length > 0 && productForm.spin_images.length < MIN_SPIN_PHOTOS) {
      setError(`The 360° spin needs at least ${MIN_SPIN_PHOTOS} photos and has ${productForm.spin_images.length}. Add ${MIN_SPIN_PHOTOS - productForm.spin_images.length} more, or remove the 360° photos.`); return;
    }
    // A new piece needs its front photo before it goes into the shop.
    if (!editing && !productForm.image.trim()) { setError("Upload the front photo before adding the product."); return; }
    if (Object.values(productForm.stock).some((left) => String(left).trim() !== "" && !/^\d{1,6}$/.test(String(left).trim()))) {
      setError("Stock quantities must be whole numbers, 0 or more. Leave a box empty if you do not count that one."); return;
    }
    const body = {
      name: productForm.name.trim(), category: productForm.category.trim(),
      price_kobo: Math.round(naira * 100), image: productForm.image.trim() || null,
      image_back: productForm.image_back.trim() || null,
      spin_images: productForm.spin_images,
      sizes: listOf(productForm.sizes), colors: listOf(productForm.colors),
      gallery: productForm.gallery,
      description: productForm.description.trim() || null,
      // Boxes left empty are not counted; the server drops counts for choices no longer offered.
      stock: Object.fromEntries(Object.entries(productForm.stock).filter(([, left]) => String(left).trim() !== "").map(([key, left]) => [key, Number(left)])),
      in_stock: productForm.in_stock, active: productForm.active,
    };
    if (await run(() => api.saveProduct(token, editing, body))) { clearForms(); await load(); onProductsChanged(); }
  };

  const shown = rows?.view === view ? rows.list : null;
  // The category picker: every category a product already has, plus ones just added here.
  const sameText = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const categories = [...categoryList, ...(view === "Products" && shown ? shown.map((row) => row.category) : []), ...extraCategories, productForm.category]
    .filter((name, index, all) => name && name.trim() && all.findIndex((other) => sameText(other, name)) === index)
    .sort((a, b) => a.localeCompare(b));
  const addCategory = () => {
    const name = (newCategory || "").trim().replace(/\s+/g, " ");
    if (!name) { setError("Type the name of the new category."); return; }
    const existing = categories.find((other) => sameText(other, name));  // The same name again picks the one already there.
    if (!existing) setExtraCategories((all) => [...all, name]);
    setProductForm((x) => ({ ...x, category: existing || name }));
    setNewCategory(null); setError("");
  };
  const submitCategory = async (event) => {
    event.preventDefault();
    const name = categoryName.trim().replace(/\s+/g, " ");
    if (!name) { setError("Type the category name."); return; }
    if (await run(() => api.saveCategory(token, editing, name))) {
      setNotice(editing ? `Category renamed to "${name}". Its products moved with it.` : `Category "${name}" added.`);
      clearForms(); await load(); if (editing) onProductsChanged();
    }
  };
  const submitZone = async (event) => {
    event.preventDefault();
    const naira = Number(String(zoneForm.fee).replace(/[₦,\s]/g, ""));
    if (!zoneForm.name.trim() || String(zoneForm.fee).trim() === "" || !(naira >= 0)) {
      setError("Enter the area name and its delivery fee in naira (0 for free)."); return;
    }
    const body = { name: zoneForm.name.trim(), fee_kobo: Math.round(naira * 100) };
    if (await run(() => api.saveDeliveryZone(token, editing, body))) { clearForms(); await load(); }
  };

  // field is "image" (the front) or "image_back".
  const uploadPhoto = async (event, field) => {
    const file = event.target.files[0];
    event.target.value = "";  // So choosing the same file again still uploads it.
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const { blob, cutout } = await preparePhoto(file);
      const saved = await run(() => api.uploadPhoto(token, blob));
      // "#cutout" tells the shop the photo has no background, so it is shown whole and unfaded.
      if (saved) setProductForm((x) => ({ ...x, [field]: saved.url + (cutout ? "#cutout" : "") }));
    } catch {
      setError("That file could not be read as a photo. Choose a PNG, JPEG or WebP image.");
    } finally {
      setUploading(false);
    }
  };

  // Photos taken in a circle round the piece. They are put in file-name order (1, 2, … 10, 11),
  // which is the order they are shown in as the customer spins the piece.
  // 360° photos are added to the ones already there, one at a time or many together.
  // Within one pick they go in name order (1, 2, 3…), the order the piece turns in.
  const uploadSpinPhotos = async (event) => {
    const files = [...event.target.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    event.target.value = "";
    if (!files.length) return;
    const room = MAX_SPIN_PHOTOS - productForm.spin_images.length;
    if (files.length > room) {
      setError(`A 360° spin holds up to ${MAX_SPIN_PHOTOS} photos. You can add ${room} more; you chose ${files.length}.`); return;
    }
    setUploading(true);
    setError("");
    try {
      for (const [index, file] of files.entries()) {
        setSpinProgress(`${index + 1} of ${files.length}`);
        let prepared;
        try { prepared = await preparePhoto(file); } catch {
          setError(`"${file.name}" could not be read as a photo. Choose PNG, JPEG or WebP images. The photos before it were added.`); return;
        }
        const saved = await run(() => api.uploadPhoto(token, prepared.blob));
        if (!saved) return;  // run() has already shown why; the photos before this one were added.
        const url = saved.url + (prepared.cutout ? "#cutout" : "");
        setProductForm((x) => ({ ...x, spin_images: [...x.spin_images, url] }));
      }
    } finally {
      setUploading(false);
      setSpinProgress("");
    }
  };

  // More photos of the piece (side views, details), added to the ones already there.
  const uploadGalleryPhotos = async (event) => {
    const files = [...event.target.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    event.target.value = "";
    if (!files.length) return;
    const room = MAX_GALLERY_PHOTOS - productForm.gallery.length;
    if (files.length > room) {
      setError(`A piece can have ${MAX_GALLERY_PHOTOS} extra photos. ${room > 0 ? `You can add ${room} more.` : "Remove one first."}`); return;
    }
    setUploading(true);
    setError("");
    try {
      for (const file of files) {
        const { blob, cutout } = await preparePhoto(file);
        const saved = await run(() => api.uploadPhoto(token, blob));
        if (!saved) return;
        setProductForm((x) => ({ ...x, gallery: [...x.gallery, saved.url + (cutout ? "#cutout" : "")] }));
      }
    } catch {
      setError("One of those files could not be read as a photo. Choose PNG, JPEG or WebP images.");
    } finally {
      setUploading(false);
    }
  };

  const submitDiscount = async (event) => {
    event.preventDefault();
    const f = discountForm;
    const percent = f.kind === "percent";
    const value = percent ? Number(f.value) : nairaIn(f.value);
    const minimum = String(f.minimum).trim() === "" ? 0 : nairaIn(f.minimum);
    const uses = String(f.max_uses).trim() === "" ? null : Number(f.max_uses);
    if (!/^[A-Za-z0-9-]{3,30}$/.test(f.code.trim())) { setError("The code must be 3 to 30 letters, numbers or dashes, with no spaces."); return; }
    if (percent ? !(Number.isInteger(value) && value >= 1 && value <= 90) : !(value > 0)) {
      setError(percent ? "Enter the percentage off as a whole number from 1 to 90." : "Enter the amount off in naira."); return;
    }
    if (!(minimum >= 0) || (uses !== null && !(Number.isInteger(uses) && uses >= 1))) {
      setError("The minimum order must be an amount in naira, and the number of uses a whole number of 1 or more (or empty for no limit)."); return;
    }
    const body = {
      code: f.code.trim().toUpperCase(), kind: f.kind, value: percent ? value : Math.round(value * 100),
      min_subtotal_kobo: Math.round(minimum * 100), max_uses: uses,
      // The code works through the whole of its last day.
      expires_at: f.expires ? new Date(`${f.expires}T23:59:59`).toISOString() : null, active: f.active,
    };
    if (await run(() => api.saveDiscount(token, editing, body))) { clearForms(); await load(); }
  };

  const tiles = summary ? [
    ["Conversations", summary.conversations], ["FAQs", summary.faqs], ["Feedback", summary.feedback],
    ["Pending support requests", summary.pending_escalations], ["Products on sale", summary.products],
    ["Orders", summary.orders], ["Reviews", summary.reviews], ["Customer accounts", summary.customers],
  ] : [];

  return <section id="admin" className="min-h-[calc(100vh-81px)] bg-[#070707] py-16 text-white">
    <div className="mx-auto max-w-7xl px-4">
      {intro}
      {summary && <p className="mt-3 text-sm leading-7 text-neutral-400">
        AI chat answers are {summary.ai_answers ? "on" : "off (prepared answers only)"}.
        {" "}Online payment is {summary.payments ? "on" : "off"}.
        {" "}Order email alerts are {summary.order_alerts ? "on" : "off"}.
      </p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {tiles.map(([label, value]) => <div key={label} className="rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-5">
          <p className="text-xs text-neutral-400">{label}</p>
          <p className="mt-2 text-3xl font-black text-[#EDC58B]">{value}</p>
        </div>)}
      </div>
      <div className="mt-8 flex flex-wrap gap-2">
        {Object.keys(VIEWS).map((name) => <button key={name} onClick={() => setView(name)}
          className={view === name ? "rounded-xl bg-[#EDC58B] px-4 py-2 text-sm font-semibold text-black" : "rounded-xl border border-[#EDC58B]/30 px-4 py-2 text-sm"}>
          {name}</button>)}
        <button className="ml-auto rounded-xl border border-white/30 px-4 py-2 text-sm"
          onClick={() => { setShowWhatsApp((v) => !v); setShowPassword(false); setNotice(""); }}>WhatsApp number</button>
        <button className="rounded-xl border border-white/30 px-4 py-2 text-sm"
          onClick={() => { setShowPassword((v) => !v); setShowWhatsApp(false); setNotice(""); }}>Change password</button>
        <button className="rounded-xl border border-white/30 px-4 py-2 text-sm" onClick={() => saveToken("")}>Sign out</button>
      </div>
      {showPassword && <PasswordForm token={token} onDone={() => { setShowPassword(false); setNotice("Password changed."); }} />}
      {showWhatsApp && <WhatsAppForm token={token} onDone={(text) => { setShowWhatsApp(false); setNotice(text); }} />}
      {(notice || error) && <div className="sticky top-3 z-30 mt-4 space-y-2">
        {notice && <p className="rounded-xl border border-[#EDC58B]/40 bg-[#1a160f] px-4 py-3 text-sm text-[#EDC58B] shadow-lg shadow-black/60" role="status">{notice}</p>}
        {error && <p className="rounded-xl border border-red-400/50 bg-[#2a1212] px-4 py-3 text-sm text-red-200 shadow-lg shadow-black/60" role="alert">{error}</p>}
      </div>}

      {view === "FAQs" && <form onSubmit={submitFaq} className="mt-5 grid gap-3 rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-4 md:grid-cols-[1fr_1fr_2fr_auto]">
        <input aria-label="Intent name" placeholder="Intent name" value={faqForm.intent}
          onChange={(e) => setFaqForm((x) => ({ ...x, intent: e.target.value }))} className={input} />
        <input aria-label="Comma separated keywords" placeholder="Keywords, comma separated" value={faqForm.keywords}
          onChange={(e) => setFaqForm((x) => ({ ...x, keywords: e.target.value }))} className={input} />
        <textarea aria-label="Prepared answer" placeholder="Prepared answer" rows={2} value={faqForm.answer}
          onChange={(e) => setFaqForm((x) => ({ ...x, answer: e.target.value }))} className={input} />
        <div className="flex flex-col gap-2"><button type="submit" className={goldButton}>{editing ? "Save changes" : "Add FAQ"}</button>
          <button type="button" onClick={clearForms} className={plainButton}>Clear</button></div>
      </form>}

      {view === "Products" && <form onSubmit={submitProduct} className="mt-5 grid gap-3 rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-4 md:grid-cols-5">
        <div className="md:col-span-5">
          <h3 className="text-sm font-semibold text-[#EDC58B]">{editing ? `Editing: ${productForm.name || "product"}` : "Add a new product"}</h3>
          <p className="mt-1 text-xs text-neutral-500">Fill in the details and upload the photos first. Nothing is saved or shown in the shop until you press the {editing ? "Save changes" : "Add product"} button at the bottom.</p>
        </div>
        <input aria-label="Product name" placeholder="Product name" value={productForm.name} maxLength={120}
          onChange={(e) => setProductForm((x) => ({ ...x, name: e.target.value }))} className={`${input} md:col-span-2`} />
        <div className="md:col-span-2">
          {newCategory === null
            ? <select aria-label="Category" value={productForm.category} className={`${input} w-full`}
              onChange={(e) => { if (e.target.value === "\u0000new") setNewCategory(""); else setProductForm((x) => ({ ...x, category: e.target.value })); }}>
              <option value="">Choose a category</option>
              {categories.map((name) => <option key={name} value={name}>{name}</option>)}
              <option value={"\u0000new"}>+ Add a new category…</option>
            </select>
            : <div className="flex gap-2">
              <input aria-label="New category name" placeholder="New category name" autoFocus maxLength={60} value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCategory(); } if (e.key === "Escape") setNewCategory(null); }}
                className={`${input} min-w-0 flex-1`} />
              <button type="button" onClick={addCategory} className={goldButton}>Add</button>
              <button type="button" onClick={() => setNewCategory(null)} className={plainButton}>Cancel</button>
            </div>}
        </div>
        <input aria-label="Price in naira" placeholder="Price (₦)" inputMode="decimal" value={productForm.price}
          onChange={(e) => setProductForm((x) => ({ ...x, price: e.target.value }))} className={input} />
        <textarea aria-label="Description" rows={4} maxLength={3000} value={productForm.description}
          placeholder="Description (optional): fabric, fit, what it comes with, how to care for it. Press Enter for a new paragraph."
          onChange={(e) => setProductForm((x) => ({ ...x, description: e.target.value }))} className={`${input} md:col-span-5`} />
        <div className="grid gap-3 md:col-span-5 md:grid-cols-2">
          <input aria-label="Sizes" placeholder="Sizes, separated by commas (e.g. S, M, L, XL)" value={productForm.sizes}
            onChange={(e) => setProductForm((x) => ({ ...x, sizes: e.target.value }))} className={input} />
          <input aria-label="Colours" placeholder="Colours, separated by commas (e.g. Black, Wine, Gold)" value={productForm.colors}
            onChange={(e) => setProductForm((x) => ({ ...x, colors: e.target.value }))} className={input} />
          <p className="text-xs text-neutral-500 md:col-span-2">Customers must pick one of each before adding the piece to their cart. Leave a box empty if the piece has no sizes or comes in one colour.</p>
        </div>
        <fieldset className="rounded-xl border border-white/10 p-3 md:col-span-5">
          <legend className="px-1 text-xs font-semibold text-neutral-300">Stock quantity</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {variantsOf(listOf(productForm.sizes), listOf(productForm.colors)).map(([key, label]) => <label key={key} className="flex items-center justify-between gap-2 text-xs text-neutral-300">
              <span className="truncate">{label}</span>
              <input aria-label={`Stock of ${label}`} inputMode="numeric" placeholder="not counted" value={productForm.stock[key] ?? ""}
                onChange={(e) => setProductForm((x) => ({ ...x, stock: { ...x.stock, [key]: e.target.value } }))} className={`${input} w-28 shrink-0`} />
            </label>)}
          </div>
          <p className="mt-2 text-xs text-neutral-500">How many you have of each. It goes down by itself with every order and comes back if you cancel the order. 0 shows as sold out. Leave a box empty to sell without counting.</p>
        </fieldset>
        <h3 className="mt-2 text-sm font-semibold text-[#EDC58B] md:col-span-5">Photos</h3>
        {[["image", "front"], ["image_back", "back"]].map(([field, side]) => <div key={field} className="flex flex-wrap items-center gap-3 md:col-span-5">
          <label className={`${plainButton} cursor-pointer ${uploading ? "opacity-60" : ""}`}>
            {uploading ? "Uploading…" : `${productForm[field] ? "Replace" : "Upload"} ${side} photo`}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={(e) => uploadPhoto(e, field)} />
          </label>
          {/^https:\/\//.test(productForm[field]) && <>
            <img src={productForm[field]} alt={`Preview of the ${side} photo`} className="h-16 w-16 rounded-lg border border-white/15 bg-black object-contain" />
            <button type="button" className="text-xs text-red-300 underline" onClick={() => setProductForm((x) => ({ ...x, [field]: "" }))}>Remove {side} photo</button>
          </>}
          {side === "front" && !productForm.image && <span className="text-xs text-neutral-500">The main picture of the piece. {editing ? "" : "Needed before you can add the product."}</span>}
          {side === "front" && productForm.image && !/^https:\/\//.test(productForm.image) && <span className="text-xs text-neutral-500">This piece uses one of the shop's built-in pictures. Upload a photo to replace it.</span>}
          {side === "back" && <span className="text-xs text-neutral-500">Customers turn the piece round on its page to see the back.</span>}
        </div>)}
        <div className="md:col-span-5">
          <div className="flex flex-wrap items-center gap-3">
            <label className={`${plainButton} cursor-pointer ${uploading ? "opacity-60" : ""}`}>
              {spinProgress ? `Uploading ${spinProgress}…` : productForm.spin_images.length ? "Add more 360° photos" : "Add 360° photos"}
              <input type="file" multiple data-spin accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={uploadSpinPhotos} />
            </label>
            {productForm.spin_images.length > 0 && <>
              <span className={`text-xs ${productForm.spin_images.length < MIN_SPIN_PHOTOS ? "text-[#F7E0AA]" : "text-neutral-300"}`}>
                {productForm.spin_images.length} of at least {MIN_SPIN_PHOTOS} photos added{productForm.spin_images.length < MIN_SPIN_PHOTOS ? `. Add ${MIN_SPIN_PHOTOS - productForm.spin_images.length} more for the spin to work.` : ". The spin is ready."}
              </span>
              <button type="button" className="text-xs text-red-300 underline" onClick={() => setProductForm((x) => ({ ...x, spin_images: [] }))}>Remove all 360° photos</button>
            </>}
          </div>
          <p className="mt-2 text-xs text-neutral-500">Photos taken in a circle round the piece, starting from the front: {MIN_SPIN_PHOTOS} or more, up to {MAX_SPIN_PHOTOS}. Add them one at a time in order, or choose several together (hold Ctrl and click each photo, or press Ctrl+A for all in the folder). Chosen together, they are ordered by file name (1, 2, 3…).</p>
          {productForm.spin_images.length > 0 && <div className="mt-3 flex flex-wrap gap-3">
            {productForm.spin_images.map((src, index) => <span key={src} className="relative">
              <img src={src.split("#")[0]} alt={`360° photo ${index + 1}`} className="h-16 w-16 rounded-lg border border-white/15 bg-black object-contain" />
              <span className="absolute bottom-0 left-0 rounded-bl-lg rounded-tr-lg bg-black/80 px-1.5 text-[10px] text-neutral-200">{index + 1}</span>
              <button type="button" aria-label={`Remove 360° photo ${index + 1}`} className="absolute -right-2 -top-2 rounded-full border border-white/20 bg-black px-1.5 text-xs text-red-300"
                onClick={() => setProductForm((x) => ({ ...x, spin_images: x.spin_images.filter((_, i) => i !== index) }))}>×</button>
            </span>)}
          </div>}
        </div>
        <div className="flex flex-wrap items-center gap-3 md:col-span-5">
          <label className={`${plainButton} cursor-pointer ${uploading ? "opacity-60" : ""}`}>
            {uploading ? "Uploading…" : "Add side-by-side photos"}
            <input type="file" multiple data-gallery accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={uploadGalleryPhotos} />
          </label>
          {productForm.gallery.map((src, index) => <span key={src} className="relative">
            <img src={src} alt={`Extra photo ${index + 1}`} className="h-16 w-16 rounded-lg border border-white/15 bg-black object-contain" />
            <button type="button" aria-label={`Remove extra photo ${index + 1}`} className="absolute -right-2 -top-2 rounded-full border border-white/20 bg-black px-1.5 text-xs text-red-300"
              onClick={() => setProductForm((x) => ({ ...x, gallery: x.gallery.filter((_, i) => i !== index) }))}>×</button>
          </span>)}
          <span className="text-xs text-neutral-500">Side views and close-ups (up to {MAX_GALLERY_PHOTOS}). They are shown next to the front and back photos on the piece's page.</span>
        </div>
        <p className="text-xs text-neutral-500 md:col-span-5">PNG, JPEG or WebP. Photos with a transparent background look best.</p>
        <label className="flex items-center gap-2 text-xs text-neutral-300"><input type="checkbox" checked={productForm.in_stock}
          onChange={(e) => setProductForm((x) => ({ ...x, in_stock: e.target.checked }))} /> In stock</label>
        <label className="flex items-center gap-2 text-xs text-neutral-300"><input type="checkbox" checked={productForm.active}
          onChange={(e) => setProductForm((x) => ({ ...x, active: e.target.checked }))} /> Shown in the shop</label>
        <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-white/10 pt-4 md:col-span-5">
          <button type="submit" disabled={uploading} className={`${goldButton} px-6 py-3`}>{uploading ? "Uploading photos…" : editing ? "Save changes" : "Add product"}</button>
          <button type="button" onClick={clearForms} className={`${plainButton} py-3`}>{editing ? "Cancel editing" : "Clear the form"}</button>
          <span className="text-xs text-neutral-500">{editing ? "Your changes go live in the shop when you save." : "The product appears in the shop as soon as you add it."}</span>
        </div>
      </form>}

      {view === "Discounts" && <>
        <p className="mt-5 max-w-3xl text-sm leading-6 text-neutral-400">
          Customers type a code at checkout to get money off their items. Delivery is never discounted.
          Give a code out however you like: on Instagram, in a message, on a flyer.
        </p>
        <form onSubmit={submitDiscount} className="mt-4 grid gap-3 rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-4 md:grid-cols-3">
          <input aria-label="Code" placeholder="Code, for example WELCOME10" value={discountForm.code} maxLength={30}
            onChange={(e) => setDiscountForm((x) => ({ ...x, code: e.target.value }))} className={`uppercase ${input}`} />
          <select aria-label="Kind of discount" value={discountForm.kind} onChange={(e) => setDiscountForm((x) => ({ ...x, kind: e.target.value, value: "" }))} className={input}>
            <option value="percent">Percentage off</option><option value="fixed">Amount off (₦)</option>
          </select>
          <input aria-label="Discount value" inputMode="decimal" placeholder={discountForm.kind === "percent" ? "Percent off, 1 to 90" : "Amount off (₦)"} value={discountForm.value}
            onChange={(e) => setDiscountForm((x) => ({ ...x, value: e.target.value }))} className={input} />
          <input aria-label="Minimum order in naira" inputMode="decimal" placeholder="Minimum order (₦), optional" value={discountForm.minimum}
            onChange={(e) => setDiscountForm((x) => ({ ...x, minimum: e.target.value }))} className={input} />
          <input aria-label="Number of uses" inputMode="numeric" placeholder="How many orders can use it (empty: no limit)" value={discountForm.max_uses}
            onChange={(e) => setDiscountForm((x) => ({ ...x, max_uses: e.target.value }))} className={input} />
          <label className="flex items-center gap-2 text-xs text-neutral-400">Last day
            <input aria-label="Last day the code works" type="date" value={discountForm.expires}
              onChange={(e) => setDiscountForm((x) => ({ ...x, expires: e.target.value }))} className={input} /></label>
          <label className="flex items-center gap-2 text-xs text-neutral-300"><input type="checkbox" checked={discountForm.active}
            onChange={(e) => setDiscountForm((x) => ({ ...x, active: e.target.checked }))} /> Switched on</label>
          <div className="flex gap-2 md:col-span-2"><button type="submit" className={goldButton}>{editing ? "Save changes" : "Add code"}</button>
            <button type="button" onClick={clearForms} className={plainButton}>Clear</button></div>
        </form>
      </>}

      {view === "Categories" && <>
        <p className="mt-5 max-w-3xl text-sm leading-6 text-neutral-400">
          These are the categories you choose from when adding a product. Customers see a category in the shop once it has at least one product shown.
          Renaming a category renames it on all its products. A category can be deleted only when no product is in it.
        </p>
        <form onSubmit={submitCategory} className="mt-4 grid gap-3 rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-4 md:grid-cols-[1fr_auto]">
          <input aria-label="Category name" placeholder="Category name, for example Skirts" value={categoryName} maxLength={80}
            onChange={(e) => setCategoryName(e.target.value)} className={input} />
          <div className="flex gap-2"><button type="submit" className={goldButton}>{editing ? "Save new name" : "Add category"}</button>
            <button type="button" onClick={clearForms} className={plainButton}>{editing ? "Cancel" : "Clear"}</button></div>
        </form>
      </>}

      {view === "Delivery" && <>
        <p className="mt-5 max-w-3xl text-sm leading-6 text-neutral-400">
          Customers choose one of these areas at checkout and its fee is added to their total.
          With no areas listed, checkout shows no delivery fee and tells customers you will confirm it.
        </p>
        <form onSubmit={submitZone} className="mt-4 grid gap-3 rounded-2xl border border-[#EDC58B]/20 bg-[#111111] p-4 md:grid-cols-[2fr_1fr_auto]">
          <input aria-label="Delivery area" placeholder="Area, for example Kaduna or Lagos" value={zoneForm.name} maxLength={80}
            onChange={(e) => setZoneForm((x) => ({ ...x, name: e.target.value }))} className={input} />
          <input aria-label="Delivery fee in naira" placeholder="Fee (₦), 0 for free" inputMode="decimal" value={zoneForm.fee}
            onChange={(e) => setZoneForm((x) => ({ ...x, fee: e.target.value }))} className={input} />
          <div className="flex gap-2"><button type="submit" className={goldButton}>{editing ? "Save changes" : "Add area"}</button>
            <button type="button" onClick={clearForms} className={plainButton}>Clear</button></div>
        </form>
      </>}

      <div className="mt-5 max-h-[35rem] space-y-3 overflow-y-auto">
        {!shown && !error && <p className="text-sm text-neutral-400">Loading…</p>}
        {shown?.map((row) => <div key={row.id} className={card}>
          {view === "FAQs" && <>
            <h3 className="font-bold text-[#EDC58B]">{row.intent}</h3>
            <p className="mt-1 text-xs text-neutral-400">{row.keywords.join(", ")}</p>
            <p className="mt-2">{row.answer}</p>
            <div className="mt-3 flex gap-4">
              <button className="text-[#EDC58B] underline" onClick={() => {
                setEditing(row.id); setFaqForm({ intent: row.intent, keywords: row.keywords.join(", "), answer: row.answer }); setError("");
              }}>Edit</button>
              <button className="text-red-300 underline" onClick={async () => {
                if (!window.confirm(`Delete the "${row.intent}" FAQ?`)) return;
                await run(() => api.deleteFaq(token, row.id));
                clearForms(); await load(); onFaqsChanged();
              }}>Delete</button>
            </div>
          </>}
          {view === "Products" && <>
            <h3 className="font-bold text-[#EDC58B]">{row.name}</h3>
            <p className="mt-1 text-xs text-neutral-400">{row.category} · {row.in_stock ? "In stock" : "Out of stock"} · {row.active ? "Shown in the shop" : "Hidden"}</p>
            <p className="mt-2">{formatNaira(row.price_kobo)}</p>
            <p className="mt-1 text-xs text-neutral-400">{row.description ? `Description: ${row.description.length > 90 ? `${row.description.slice(0, 90)}…` : row.description}` : "No description yet"}</p>
            {(row.sizes?.length > 0 || row.colors?.length > 0) && <p className="mt-1 text-xs text-neutral-400">
              {[row.sizes?.length > 0 && `Sizes: ${row.sizes.join(", ")}`, row.colors?.length > 0 && `Colours: ${row.colors.join(", ")}`].filter(Boolean).join(" · ")}
            </p>}
            {Object.keys(row.stock || {}).length > 0 && <p className="mt-1 text-xs text-neutral-400">
              Stock: {variantsOf(row.sizes || [], row.colors || []).filter(([key]) => key in row.stock).map(([key, label]) => `${label === "This piece" ? "" : `${label} `}${row.stock[key]}`).join(", ")}
            </p>}
            <div className="mt-3 flex gap-4">
              <button className="text-[#EDC58B] underline" onClick={() => {
                setEditing(row.id); setError("");
                setProductForm({ name: row.name, category: row.category, price: String(row.price_kobo / 100), description: row.description || "", image: row.image || "", image_back: row.image_back || "", spin_images: row.spin_images || [], sizes: (row.sizes || []).join(", "), colors: (row.colors || []).join(", "), gallery: row.gallery || [], stock: Object.fromEntries(Object.entries(row.stock || {}).map(([key, left]) => [key, String(left)])), in_stock: row.in_stock, active: row.active });
              }}>Edit</button>
              <button className="text-red-300 underline" onClick={async () => {
                if (!window.confirm(`Delete "${row.name}" for good? It will be removed from the shop and this list. This cannot be undone.`)) return;
                if (await run(() => api.deleteProduct(token, row.id)) !== undefined) setNotice(`"${row.name}" was deleted.`);
                clearForms(); await load(); onProductsChanged();
              }}>Delete</button>
            </div>
          </>}
          {view === "Categories" && <>
            <h3 className="font-bold text-[#EDC58B]">{row.name}</h3>
            <p className="mt-2 text-neutral-400">{row.products === 0 ? "No products yet" : `${row.products} product${row.products === 1 ? "" : "s"}`}</p>
            <div className="mt-3 flex gap-4">
              <button className="text-[#EDC58B] underline" onClick={() => { setEditing(row.id); setCategoryName(row.name); setError(""); setNotice(""); }}>Rename</button>
              {row.products === 0
                ? <button className="text-red-300 underline" onClick={async () => {
                  if (!window.confirm(`Delete the "${row.name}" category?`)) return;
                  if (await run(() => api.deleteCategory(token, row.id)) !== undefined) setNotice(`Category "${row.name}" deleted.`);
                  clearForms(); await load();
                }}>Delete</button>
                : <span className="text-xs text-neutral-500">Move its products to another category before deleting.</span>}
            </div>
          </>}
          {view === "Delivery" && <>
            <h3 className="font-bold text-[#EDC58B]">{row.name}</h3>
            <p className="mt-2">{row.fee_kobo ? formatNaira(row.fee_kobo) : "Free"}</p>
            <div className="mt-3 flex gap-4">
              <button className="text-[#EDC58B] underline" onClick={() => {
                setEditing(row.id); setZoneForm({ name: row.name, fee: String(row.fee_kobo / 100) }); setError("");
              }}>Edit</button>
              <button className="text-red-300 underline" onClick={async () => {
                if (!window.confirm(`Remove the "${row.name}" delivery area?`)) return;
                await run(() => api.deleteDeliveryZone(token, row.id));
                clearForms(); await load();
              }}>Delete</button>
            </div>
          </>}
          {view === "Orders" && <>
            <p className="text-xs text-[#EDC58B]">{row.reference} · {new Date(row.created_at).toLocaleString()}</p>
            <p className="mt-2 font-semibold">{row.customer_name} · {formatNaira(row.total_kobo)}</p>
            <p className="mt-1 text-neutral-400">{row.phone} · {row.email}</p>
            <p className="mt-1 text-neutral-400">{row.address}</p>
            <p className="mt-1 text-neutral-400">
              Delivery: {row.delivery_zone ? `${row.delivery_zone}, ${row.delivery_fee_kobo ? formatNaira(row.delivery_fee_kobo) : "free"} (included in the total)` : "not included in the total"}
            </p>
            {row.discount_code && <p className="mt-1 text-neutral-400">Discount: code {row.discount_code}, {formatNaira(row.discount_kobo)} off (already taken off the total)</p>}
            {row.note && <p className="mt-1 text-neutral-400">Note: {row.note}</p>}
            <ul className="mt-2 list-disc pl-5">
              {row.items.map((item, index) => <li key={index}>{item.quantity} × {item.name}{(item.size || item.color) && ` · ${optionsLabel(item.size, item.color)}`} ({formatNaira(item.unit_price_kobo)} each)</li>)}
            </ul>
            <select value={row.status} aria-label="Order status" className="mt-3 rounded-lg border border-[#EDC58B]/30 bg-black p-2 text-[#EDC58B]"
              onChange={async (e) => { await run(() => api.setOrderStatus(token, row.id, e.target.value)); await load(); }}>
              {Object.entries(ORDER_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </>}
          {view === "Discounts" && <>
            <h3 className="font-bold text-[#EDC58B]">{row.code}</h3>
            <p className="mt-2">{row.kind === "percent" ? `${row.value}% off the items` : `${formatNaira(row.value)} off`}{row.min_subtotal_kobo > 0 && ` on orders of ${formatNaira(row.min_subtotal_kobo)} or more`}</p>
            <p className="mt-1 text-xs text-neutral-400">
              Used on {row.used} {row.used === 1 ? "order" : "orders"}{row.max_uses != null && ` of ${row.max_uses}`}
              {row.expires_at && ` · last day ${new Date(row.expires_at).toLocaleDateString()}`}
              {" · "}{!row.active ? "Switched off" : row.expires_at && new Date(row.expires_at) < new Date() ? "Expired" : row.max_uses != null && row.used >= row.max_uses ? "Used up" : "Working"}
            </p>
            <div className="mt-3 flex gap-4">
              <button className="text-[#EDC58B] underline" onClick={() => {
                const last = row.expires_at ? new Date(row.expires_at) : null;
                setEditing(row.id); setError("");
                setDiscountForm({ code: row.code, kind: row.kind, value: String(row.kind === "percent" ? row.value : row.value / 100),
                  minimum: row.min_subtotal_kobo ? String(row.min_subtotal_kobo / 100) : "", max_uses: row.max_uses == null ? "" : String(row.max_uses),
                  expires: last ? `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, "0")}-${String(last.getDate()).padStart(2, "0")}` : "", active: row.active });
              }}>Edit</button>
              <button className="text-red-300 underline" onClick={async () => {
                if (!window.confirm(`Delete the code ${row.code}? Orders that already used it keep their discount.`)) return;
                await run(() => api.deleteDiscount(token, row.id));
                clearForms(); await load();
              }}>Delete</button>
            </div>
          </>}
          {view === "Customers" && <>
            <h3 className="font-bold text-[#EDC58B]">{row.name}</h3>
            <p className="mt-1 text-xs text-neutral-400">Joined {new Date(row.created_at).toLocaleDateString()} · {row.orders} {row.orders === 1 ? "order" : "orders"} placed while signed in</p>
            <p className="mt-2"><a className="underline" href={`mailto:${row.email}`}>{row.email}</a>{row.phone && ` · ${row.phone}`}</p>
          </>}
          {view === "Reviews" && <>
            <h3 className="font-bold text-[#EDC58B]">{row.product_name}</h3>
            <p className="mt-1 text-xs text-neutral-400">{"★".repeat(row.rating)}{"☆".repeat(5 - row.rating)} · {row.name} · order {row.order_reference} · {new Date(row.created_at).toLocaleString()}</p>
            {row.comment ? <p className="mt-2 whitespace-pre-line break-words">{row.comment}</p> : <p className="mt-2 text-neutral-500">No comment, stars only.</p>}
            <p className="mt-2 text-xs text-neutral-400">{row.hidden ? "Hidden: customers cannot see it and it does not count in the rating." : "Shown in the shop."}</p>
            <div className="mt-3 flex gap-4">
              <button className="text-[#EDC58B] underline" onClick={async () => { await run(() => api.setReviewHidden(token, row.id, !row.hidden)); await load(); onProductsChanged(); }}>{row.hidden ? "Show again" : "Hide"}</button>
              <button className="text-red-300 underline" onClick={async () => {
                if (!window.confirm("Delete this review for good?")) return;
                await run(() => api.deleteReview(token, row.id)); await load(); onProductsChanged();
              }}>Delete</button>
            </div>
          </>}
          {["Conversations", "Feedback", "Support requests"].includes(view) && <>
            <p className="text-xs text-[#EDC58B]">{row.rating || row.status || row.intent} · {new Date(row.created_at).toLocaleString()}</p>
            <p className="mt-2">{row.question}</p>
            {row.answer && <p className="mt-2 text-neutral-400">{row.answer}</p>}
            {view === "Support requests" && <>
              <p className="mt-2 text-neutral-300">Contact: {row.contact || "not given"}</p>
              <select value={row.status} aria-label="Support request status" className="mt-3 rounded-lg border border-[#EDC58B]/30 bg-black p-2 text-[#EDC58B]"
                onChange={async (e) => { await run(() => api.setEscalationStatus(token, row.id, e.target.value)); await load(); }}>
                <option value="Pending">Pending</option><option value="In review">In review</option><option value="Resolved">Resolved</option>
              </select>
            </>}
          </>}
        </div>)}
        {shown && !shown.length && <p className="text-sm text-neutral-400">No records yet.</p>}
      </div>
    </div>
  </section>;
}
