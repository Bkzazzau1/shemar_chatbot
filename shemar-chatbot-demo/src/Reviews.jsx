// Customer reviews on a product's page: the average, what buyers wrote, and the form to add one.
// Only someone who bought the piece can review it, so the form asks for their order reference and email.
import { Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "./api.js";

const input = "w-full border border-white/20 bg-black p-3 text-sm text-white outline-none placeholder:text-neutral-500 focus:border-[#D4AF37]";
// The tracking page leaves the order here when the customer presses "Review" on one of its pieces.
export const REVIEW_KEY = "shemar_review";
const BOUGHT = ["paid", "processing", "shipped", "delivered"];
export const canReview = (order) => BOUGHT.includes(order.status);

function stored(key, storage) {
  try { return JSON.parse(storage.getItem(key) || "null"); } catch { return null; }
}

export function Stars({ value, size = 14 }) {
  return <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={size} aria-hidden="true"
      className={star <= Math.round(value) ? "fill-[#D4AF37] text-[#D4AF37]" : "text-neutral-600"} />)}
  </span>;
}

export default function Reviews({ product, onChanged }) {
  const [reviews, setReviews] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ reference: "", email: "", name: "", rating: 0, comment: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [thanks, setThanks] = useState(false);
  const section = useRef(null);

  const load = () => api.productReviews(product.id).then(setReviews).catch(() => setReviews([]));
  useEffect(() => {
    setReviews(null); setError(""); setThanks(false);
    load();
    // Start from the order the customer came from, or the one last placed in this browser.
    const sent = stored(REVIEW_KEY, sessionStorage);
    const from = sent || stored("shemar_last_order", localStorage);
    setForm({ reference: from?.reference || "", email: from?.email || "", name: "", rating: 0, comment: "" });
    const invited = String(sent?.product_id) === String(product.id);
    setOpen(invited);
    if (invited) {
      try { sessionStorage.removeItem(REVIEW_KEY); } catch { /* Nothing to clear. */ }
      window.setTimeout(() => section.current?.scrollIntoView({ block: "start" }), 300);
    }
  }, [product.id]);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.rating) { setError("Choose how many stars you give this piece."); return; }
    setBusy(true);
    setError("");
    try {
      await api.addReview(product.id, {
        reference: form.reference.trim().toUpperCase(), email: form.email.trim(), name: form.name.trim(),
        rating: form.rating, comment: form.comment.trim() || null,
      });
      setThanks(true); setOpen(false);
      await load();
      onChanged?.();
    } catch (e) {
      setError(e.status ? e.message : "Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  const field = (name) => ({ value: form[name], onChange: (e) => setForm((x) => ({ ...x, [name]: e.target.value })) });
  const count = reviews?.length ?? product.review_count ?? 0;

  return <section ref={section} id="reviews" className="border-t border-white/10 px-5 py-14 sm:px-8" aria-label="Customer reviews">
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#D4AF37]">Customer reviews</p>
          {count > 0 && product.rating != null
            ? <p className="mt-3 flex items-center gap-3 text-sm text-neutral-300"><Stars value={product.rating} size={17} /> {product.rating} out of 5 · {count} {count === 1 ? "review" : "reviews"}</p>
            : <p className="mt-3 text-sm text-neutral-400">{reviews === null ? "Loading reviews…" : "No reviews yet. Bought this piece? Be the first to review it."}</p>}
        </div>
        {!open && <button type="button" onClick={() => { setOpen(true); setThanks(false); }}
          className="border border-[#D4AF37]/60 px-5 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-black">Write a review</button>}
      </div>
      {thanks && <p role="status" className="mt-5 border border-[#D4AF37]/30 bg-[#D4AF37]/[0.06] p-3 text-sm text-[#F4E5BD]">Thank you. Your review is now on this page.</p>}

      {open && <form onSubmit={submit} className="mt-6 grid max-w-2xl gap-3 border border-white/10 bg-[#0b0a08] p-5 sm:grid-cols-2">
        <p className="text-xs leading-5 text-neutral-400 sm:col-span-2">Reviews come from customers who bought this piece. Enter the reference and email of your order; neither is shown.</p>
        <input aria-label="Order reference" placeholder="Order reference (SHM-XXXXXXXX)" required maxLength={20} autoCapitalize="characters" className={`uppercase ${input}`} {...field("reference")} />
        <input aria-label="Email used for the order" type="email" placeholder="Email used for the order" required autoComplete="email" className={input} {...field("email")} />
        <input aria-label="Name to show" placeholder="Name to show with your review" required maxLength={60} autoComplete="given-name" className={`sm:col-span-2 ${input}`} {...field("name")} />
        <div className="flex items-center gap-3 sm:col-span-2" role="radiogroup" aria-label="Your rating">
          <span className="text-xs uppercase tracking-[0.2em] text-neutral-500">Your rating</span>
          {[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" role="radio" aria-checked={form.rating === star} aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
            onClick={() => { setForm((x) => ({ ...x, rating: star })); setError(""); }} className="p-1">
            <Star size={24} className={star <= form.rating ? "fill-[#D4AF37] text-[#D4AF37]" : "text-neutral-500 hover:text-[#D4AF37]"} />
          </button>)}
        </div>
        <textarea aria-label="Your review" rows={4} maxLength={1500} placeholder="What did you think of it? (optional)" className={`sm:col-span-2 ${input}`} {...field("comment")} />
        {error && <p role="alert" className="text-sm text-red-300 sm:col-span-2">{error}</p>}
        <div className="flex gap-3 sm:col-span-2">
          <button type="submit" disabled={busy} className="bg-[#D4AF37] px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-black transition hover:bg-[#F0D681] disabled:opacity-60">{busy ? "Sending…" : "Post review"}</button>
          <button type="button" onClick={() => { setOpen(false); setError(""); }} className="border border-white/25 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-200">Cancel</button>
        </div>
      </form>}

      {reviews?.length > 0 && <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {reviews.map((review) => <li key={review.id} className="border border-white/10 bg-[#0b0a08] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Stars value={review.rating} />
            <span className="text-xs text-neutral-500">{new Date(review.created_at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</span>
          </div>
          {review.comment && <p className="mt-3 whitespace-pre-line break-words text-sm leading-6 text-neutral-200">{review.comment}</p>}
          <p className="mt-3 text-xs text-neutral-400">{review.name} · <span className="text-[#D4AF37]">Bought this piece</span></p>
        </li>)}
      </ul>}
    </div>
  </section>;
}
