// The shop's home page and product view: pieces hang on a gold rail, and selecting one
// brings it forward with its details.
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Heart, Minus, Plus, Search, SlidersHorizontal, Star, X } from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { formatNaira, soldOut as isSoldOut, stockLeft, whatsappLink } from "./api.js";
import Reviews from "./Reviews.jsx";

// Line drawings used until a product has its own photo, one per kind of piece.
const DRAWINGS = {
  gown: <>
    <path d="M70 18 L90 30 Q100 40 110 30 L130 18 L139 62 Q121 92 125 122 L172 280 Q100 298 28 280 L75 122 Q79 92 61 62 Z" />
    <path className="detail" d="M75 122 Q100 132 125 122 M100 132 L96 286" />
  </>,
  abaya: <>
    <path d="M80 18 Q100 34 120 18 L187 112 L166 132 L139 98 L151 286 L49 286 L61 98 L34 132 L13 112 Z" />
    <path className="detail" d="M100 30 L100 286 M80 18 Q100 46 120 18" />
  </>,
  kaftan: <>
    <path d="M78 18 Q100 36 122 18 L192 70 L182 152 L151 142 L157 286 L43 286 L49 142 L18 152 L8 70 Z" />
    <path className="detail" d="M100 30 L100 96 M88 60 H112 M88 74 H112 M43 250 H157" />
  </>,
  blazer: <>
    <path d="M74 18 L100 62 L126 18 L161 40 L187 152 L161 160 L151 92 L151 236 L49 236 L49 92 L39 160 L13 152 L39 40 Z" />
    <path className="detail" d="M74 18 L100 118 L126 18 M100 118 L100 236 M108 150 h.1 M108 180 h.1 M62 190 H86 M114 190 H138" />
  </>,
  scarf: <>
    <path d="M66 30 L110 20 L134 268 L96 282 Z" />
    <path className="detail" d="M101 281 v13 M110 278 v13 M119 275 v13 M128 271 v13" />
    <path d="M90 20 L136 34 L120 214 L80 200 Z" />
    <path className="detail" d="M86 202 v12 M95 205 v12 M104 208 v12 M113 211 v12 M94 44 L130 55" />
  </>,
  bag: <>
    <path className="detail" d="M64 124 Q100 14 136 124" />
    <path d="M38 124 L162 124 L178 262 Q100 276 22 262 Z" />
    <path className="detail" d="M34 160 Q100 176 166 160 M94 168 h12 v22 h-12 Z" />
  </>,
  heels: <>
    <path d="M16 238 Q62 220 98 176 Q124 140 170 118 L182 136 Q154 172 154 204 L160 276 L148 276 L134 208 Q100 246 58 256 L18 258 Z" />
    <path className="detail" d="M98 176 Q128 178 154 204" />
  </>,
  jewelry: <>
    <path className="detail" d="M36 40 Q100 250 164 40" />
    <path className="detail" d="M52 44 Q100 200 148 44" />
    <path d="M100 170 L120 196 L100 232 L80 196 Z" />
    <path className="detail" d="M80 196 H120 M100 170 V232" />
  </>,
};
const DRAWING_FOR = {
  "fashion dress": "gown", gowns: "gown", abaya: "abaya", kaftan: "kaftan", "corporate wear": "blazer",
  scarf: "scarf", bags: "bag", shoes: "heels", accessories: "jewelry",
};

// A product as it appears on the rail and in the product view: its photo, or a drawing.
export function Piece({ product, eager = false }) {
  if (product.image) {
    // Photos uploaded with a transparent background are marked "#cutout" and shown whole.
    return <img className={product.image.endsWith("#cutout") ? "shemar-piece-cutout" : "shemar-piece-photo"} src={product.image} alt="" loading={eager ? "eager" : "lazy"} draggable={false} />;
  }
  return <svg className="shemar-piece-drawing" viewBox="0 0 200 300" aria-hidden="true">
    {DRAWINGS[DRAWING_FOR[product.category.toLowerCase()] || "gown"]}
  </svg>;
}

// The piece on the product page, on a turntable: drag it sideways to spin it all the way
// round, or let it spin by itself. With photos taken in a circle round the piece
// (spin_images) the spin steps through them; otherwise the front and back photos turn as a card.
const MIN_SPIN_PHOTOS = 4;
const SPIN_SPEED = 0.05;  // Degrees per millisecond: a full turn in about seven seconds.

function Turntable({ product }) {
  const frames = product.spin_images?.length >= MIN_SPIN_PHOTOS ? product.spin_images : null;
  const [angle, setAngle] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [target, setTarget] = useState(null);  // The angle a Front or Back press is turning to.
  const current = useRef(0);
  const drag = useRef(null);
  const move = (value) => { current.current = value; setAngle(value); };
  useEffect(() => { move(0); setSpinning(false); setTarget(null); }, [product.id]);

  useEffect(() => {
    if (dragging || (!spinning && target === null)) return undefined;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = Math.min(now - last, 50);
      last = now;
      if (target === null) {
        move(current.current + elapsed * SPIN_SPEED);
      } else {
        const left = target - current.current;
        const step = elapsed * Math.max(0.08, Math.abs(left) * 0.009);  // Quick at first, easing in.
        if (Math.abs(left) <= step) { move(target); setTarget(null); return; }
        move(current.current + Math.sign(left) * step);
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [dragging, spinning, target]);

  const turned = ((angle % 360) + 360) % 360;
  const showingBack = turned > 90 && turned < 270;
  const turnTo = (back) => {
    const side = back ? 180 : 0;
    setSpinning(false);
    setTarget(side + Math.round((current.current - side) / 360) * 360);
  };
  const release = () => { drag.current = null; setDragging(false); };
  const onKeyDown = (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();  // Otherwise the arrow keys would also move on to the next piece.
    setSpinning(false); setTarget(null);
    move(current.current + (event.key === "ArrowRight" ? 15 : -15));
  };
  const shownFrame = frames ? Math.round((turned / 360) * frames.length) % frames.length : 0;
  const pill = (on) => `rounded-full px-5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] transition ${on ? "bg-[#EDC58B] text-black" : "text-neutral-300 hover:text-[#EDC58B]"}`;

  return <>
    <div className={`shemar-turn ${dragging ? "is-dragging" : ""}`} tabIndex={0} role="img" onKeyDown={onKeyDown}
      aria-label={`${product.name}, turned ${Math.round(turned)} degrees. Drag or use the left and right arrow keys to spin it.`}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, start: current.current };
        setSpinning(false); setTarget(null); setDragging(true);
      }}
      onPointerMove={(event) => { if (drag.current) move(drag.current.start + (event.clientX - drag.current.x) * 0.7); }}
      onPointerUp={release} onPointerCancel={release}>
      {frames
        ? <div className="shemar-turn-inner" data-frame={shownFrame}>
          {frames.map((src, index) => <span key={src} className={`shemar-face ${index === shownFrame ? "" : "shemar-face-hidden"}`}>
            <Piece product={{ ...product, image: src }} eager />
          </span>)}
        </div>
        : <div className="shemar-turn-inner" style={{ transform: `rotateY(${angle}deg)` }}>
          <span className="shemar-face"><Piece product={product} eager /></span>
          <span className={`shemar-face shemar-face-back ${product.image_back ? "" : "shemar-face-unseen"}`}>
            <Piece product={product.image_back ? { ...product, image: product.image_back } : product} eager />
            {product.image && !product.image_back && <span className="shemar-face-note">Back photo coming soon</span>}
          </span>
        </div>}
    </div>
    <div className="mt-4 flex flex-col items-center gap-2">
      <div className="flex rounded-full border border-[#EDC58B]/40 p-1" role="group" aria-label="Turn the piece">
        <button type="button" aria-pressed={!spinning && !showingBack} onClick={() => turnTo(false)} className={pill(!spinning && !showingBack)}>Front</button>
        <button type="button" aria-pressed={!spinning && showingBack} onClick={() => turnTo(true)} className={pill(!spinning && showingBack)}>Back</button>
        <button type="button" aria-pressed={spinning} onClick={() => { setTarget(null); setSpinning((on) => !on); }} className={pill(spinning)}>{spinning ? "Stop" : "Spin 360°"}</button>
      </div>
      <p className="text-[11px] text-neutral-500">Drag the piece to spin it all the way round</p>
    </div>
  </>;
}

function Hook() {
  return <svg className="shemar-hook" viewBox="0 0 48 46" aria-hidden="true">
    <path d="M24 30 V16 Q24 9 30 7 Q35 5 33 1.5 Q30 -1 26 2" />
    <path d="M24 30 L3 43 H45 Z" />
  </svg>;
}

// The customer's wishlist: { has(id), toggle(product) }. Provided by the shop (App.jsx).
export const WishContext = createContext({ has: () => false, toggle: () => {} });

// The heart that saves a piece to the wishlist, or takes it off.
function WishButton({ product, className = "" }) {
  const wish = useContext(WishContext);
  const saved = wish.has(product.id);
  return <button type="button" aria-pressed={saved} onClick={() => wish.toggle(product)} className={`shemar-heart ${className}`}
    aria-label={saved ? `Remove ${product.name} from your wishlist` : `Save ${product.name} to your wishlist`}>
    <Heart size={16} className={saved ? "fill-[#EDC58B]" : ""} />
  </button>;
}

function Hung({ product, hook = true }) {
  return <span className="shemar-hung-wrap">
    <a href={`#product-${product.id}`} className="shemar-hung" aria-label={`${product.name}, ${product.price}`}>
      {hook && <Hook />}
      <span className="shemar-piece"><Piece product={product} /></span>
      <span className="mt-4 block text-xs font-semibold uppercase tracking-[0.14em] text-[#EDE6D6] sm:text-sm">{product.name}</span>
      <span className="mt-1.5 block text-sm text-[#EDC58B] sm:text-base">
        {product.price}{isSoldOut(product) && <span className="text-neutral-500"> · Out of stock</span>}
      </span>
    </a>
    <WishButton product={product} className="shemar-heart-corner" />
  </span>;
}

// The pieces the customer has saved, kept in this browser.
export function Wishlist({ products }) {
  const wish = useContext(WishContext);
  const saved = products.filter((product) => wish.has(product.id));
  return <section id="wishlist" className="min-h-[70vh] px-5 pb-20 pt-10 sm:px-8">
    <div className="mx-auto max-w-6xl">
      <a href="#products" className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-400 transition hover:text-[#EDC58B]">
        <ArrowLeft size={14} /> The collection
      </a>
      <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.35em] text-[#EDC58B]">Your wishlist</p>
      <h2 className="shemar-display mt-3 text-4xl font-medium text-[#FBF5E9] sm:text-5xl">{saved.length ? "Pieces you saved" : "Nothing saved yet"}</h2>
      <p className="mt-4 max-w-xl text-sm leading-7 text-neutral-400">
        {saved.length
          ? "Saved on this phone or computer only. Press the heart on a piece to take it off the list."
          : "Press the heart on any piece to keep it here for later. Your wishlist is saved on this phone or computer."}
      </p>
      {saved.length > 0
        ? <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-4">
          {saved.map((product) => <Hung key={product.id} product={product} hook={false} />)}
        </div>
        : <a href="#products" className="mt-8 inline-block border-b border-[#EDC58B] pb-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#EDC58B]">View the collection</a>}
    </div>
  </section>;
}

// Price bands offered as one-tap filters, in naira. Only the bands that hold a piece are shown.
const PRICE_BANDS = [[0, 20000], [20000, 50000], [50000, 100000], [100000, null]];
const bandLabel = ([from, to]) => (!from ? `Under ${formatNaira(to * 100)}` : to === null ? `Over ${formatNaira(from * 100)}` : `${formatNaira(from * 100)} – ${formatNaira(to * 100)}`);
const naira = (product) => (product.price_kobo || 0) / 100;
// A typed price: digits only, or null when the box is empty.
const typedPrice = (text) => { const digits = String(text).replace(/[^0-9]/g, ""); return digits ? Number(digits) : null; };

export function Home({ products, onTryChatbot }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("featured");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const scroller = useRef(null);
  const categories = useMemo(() => ["All", ...new Set(products.map((p) => p.category))], [products]);
  const bands = useMemo(() => PRICE_BANDS.filter(([from, to]) => products.some((p) => naira(p) >= from && (to === null || naira(p) < to))), [products]);
  const low = typedPrice(minPrice);
  const high = typedPrice(maxPrice);
  // Every word typed has to appear somewhere in the piece's name, category, description, sizes or colours.
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = products.filter((p) => {
    const text = [p.name, p.category, p.description, ...(p.sizes || []), ...(p.colors || [])].filter(Boolean).join(" ").toLowerCase();
    return (category === "All" || p.category === category)
      && words.every((word) => text.includes(word))
      && (low === null || naira(p) >= low)
      && (high === null || naira(p) <= high);
  });
  const shown = sort === "featured" ? matches : [...matches].sort((a, b) => (sort === "low" ? naira(a) - naira(b) : naira(b) - naira(a)));
  const priceSet = low !== null || high !== null;
  const active = (priceSet ? 1 : 0) + (sort !== "featured" ? 1 : 0);
  const inBand = ([from, to]) => low === (from || null) && high === to;
  const pickBand = (band) => {
    if (inBand(band)) { setMinPrice(""); setMaxPrice(""); return; }
    setMinPrice(band[0] ? String(band[0]) : ""); setMaxPrice(band[1] === null ? "" : String(band[1]));
  };
  const clearAll = () => { setQuery(""); setCategory("All"); setMinPrice(""); setMaxPrice(""); setSort("featured"); };
  const slide = (direction) => scroller.current?.scrollBy({ left: direction * scroller.current.clientWidth * 0.7, behavior: "smooth" });
  // A new search or filter starts the rail from its first piece again.
  useEffect(() => { scroller.current?.scrollTo({ left: 0 }); }, [query, category, minPrice, maxPrice, sort]);

  return <>
    <span id="home" />
    <section id="products" className="pb-12 pt-5 sm:pb-24 sm:pt-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:px-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#EDC58B]">The Collection</p>
          <p className="mt-1.5 text-xs text-neutral-500 sm:mt-2" aria-live="polite">{shown.length} {shown.length === 1 ? "piece" : "pieces"}<span className="hidden sm:inline"> · Select a piece to view it</span><span className="sm:hidden"> · Swipe to browse</span></p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex min-w-0 flex-1 items-center gap-2 border-b border-white/20 pb-1.5 text-neutral-400 focus-within:border-[#EDC58B] sm:w-64 sm:flex-none">
            <Search size={15} className="shrink-0" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the collection" aria-label="Search products" enterKeyHint="search"
              className="shemar-search min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-neutral-500 sm:text-sm" />
            {query && <button type="button" aria-label="Clear the search" onClick={() => setQuery("")} className="shrink-0 text-neutral-500 hover:text-[#EDC58B]"><X size={15} /></button>}
          </label>
          <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-controls="price-filter"
            className={`flex shrink-0 items-center gap-2 border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] transition ${filtersOpen || active ? "border-[#EDC58B] text-[#EDC58B]" : "border-white/20 text-neutral-300 hover:border-[#EDC58B] hover:text-[#EDC58B]"}`}>
            <SlidersHorizontal size={14} /> Price{active > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-[#EDC58B] px-1 text-[10px] leading-none tracking-normal text-black">{active}</span>}
          </button>
        </div>
      </div>

      {filtersOpen && <div id="price-filter" className="mx-auto mt-4 max-w-7xl px-5 sm:px-8">
        <div className="border border-white/10 bg-white/[0.03] p-4 sm:p-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Price range">
            {bands.map((band) => <button key={band.join("-")} type="button" onClick={() => pickBand(band)} aria-pressed={inBand(band)}
              className={`border px-3 py-2 text-xs transition ${inBand(band) ? "border-[#EDC58B] bg-[#EDC58B] font-semibold text-black" : "border-white/20 text-neutral-200 hover:border-[#EDC58B] hover:text-[#EDC58B]"}`}>
              {bandLabel(band)}
            </button>)}
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-3">
            {[["Lowest price (₦)", minPrice, setMinPrice, "From"], ["Highest price (₦)", maxPrice, setMaxPrice, "To"]].map(([label, value, change, hint]) => <label key={label} className="w-[calc(50%-0.5rem)] text-[11px] uppercase tracking-[0.16em] text-neutral-500 sm:w-36">
              {label}
              <input inputMode="numeric" value={value} onChange={(e) => change(e.target.value.replace(/[^0-9]/g, "").slice(0, 9))} placeholder={hint}
                className="mt-1.5 block w-full border border-white/20 bg-transparent px-3 py-2 text-base tracking-normal text-white outline-none placeholder:text-neutral-600 focus:border-[#EDC58B] sm:text-sm" />
            </label>)}
            <label className="w-full text-[11px] uppercase tracking-[0.16em] text-neutral-500 sm:w-52">
              Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value)}
                className="mt-1.5 block w-full border border-white/20 bg-black px-3 py-2 text-base tracking-normal text-white outline-none focus:border-[#EDC58B] sm:text-sm">
                <option value="featured">Featured</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
              </select>
            </label>
            {active > 0 && <button type="button" onClick={() => { setMinPrice(""); setMaxPrice(""); setSort("featured"); }}
              className="border-b border-neutral-500 pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-300 hover:border-[#EDC58B] hover:text-[#EDC58B]">Clear price</button>}
          </div>
          {low !== null && high !== null && low > high && <p className="mt-3 text-xs text-[#F7E0AA]">The lowest price is above the highest price, so nothing can match.</p>}
        </div>
      </div>}

      <div className="shemar-filters mx-auto mt-4 flex max-w-7xl gap-6 overflow-x-auto px-5 pb-2 sm:mt-6 sm:px-8">
        {categories.map((name) => <button key={name} type="button" onClick={() => setCategory(name)} aria-pressed={category === name}
          className={`shrink-0 border-b pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] transition ${category === name ? "border-[#EDC58B] text-[#EDC58B]" : "border-transparent text-neutral-500 hover:text-neutral-200"}`}>
          {name === "All" ? "All pieces" : name}
        </button>)}
      </div>

      <div className="relative mt-5 sm:mt-12">
        <div ref={scroller} className="shemar-rail-scroller">
          <div className="shemar-rail-track">
            <span className="shemar-rail-bar" aria-hidden="true" />
            {shown.map((product, index) => <motion.div key={product.id} className="shemar-rail-slot"
              initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: Math.min(index, 8) * 0.06 }}>
              <Hung product={product} />
            </motion.div>)}
          </div>
        </div>
        {shown.length > 3 && <>
          <button type="button" aria-label="Slide the rail left" onClick={() => slide(-1)} className="shemar-rail-arrow shemar-rail-slide left-3 sm:left-6"><ArrowLeft size={16} /></button>
          <button type="button" aria-label="Slide the rail right" onClick={() => slide(1)} className="shemar-rail-arrow shemar-rail-slide right-3 sm:right-6"><ArrowRight size={16} /></button>
        </>}
        {!shown.length && <div className="mt-10 px-5 text-center">
          <p className="text-sm text-neutral-400">No pieces match{query.trim() ? ` “${query.trim()}”` : ""}{priceSet ? " in that price range" : ""}.</p>
          <button type="button" onClick={clearAll} className="mt-4 border-b border-[#EDC58B] pb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#EDC58B]">Show all pieces</button>
        </div>}
      </div>
    </section>

    <section className="shemar-hero border-t border-white/10 px-5 text-center">
      <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7 }}>
        <img src="/logo-full.webp" alt="Shemar Collections" width="659" height="575" loading="lazy" className="shemar-logo mx-auto h-auto w-44 sm:w-56" />
        <h2 className="shemar-display mx-auto mt-5 max-w-4xl text-4xl font-medium leading-[1.05] text-[#FBF5E9] sm:text-6xl lg:text-7xl">
          A little luxury.<br /><span className="text-[#EDC58B]">Every day.</span>
        </h2>
        <p className="mx-auto mt-6 max-w-md text-sm leading-7 text-neutral-400">
          A thoughtfully curated collection of women's fashion.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-6 text-xs font-semibold uppercase tracking-[0.2em]">
          <button type="button" onClick={onTryChatbot} className="border-b border-[#EDC58B] pb-1 uppercase tracking-[0.2em] text-[#EDC58B] transition hover:text-[#F7E0AA]">Chat with us</button>
          <a href="#track" className="border-b border-transparent pb-1 text-neutral-300 transition hover:border-neutral-300">Track an order</a>
        </div>
      </motion.div>
    </section>

    <section className="border-t border-white/10 px-5 py-14 sm:px-8">
      <div className="mx-auto grid max-w-5xl gap-10 text-center md:grid-cols-3">
        {[
          ["Nationwide Delivery", "Fast delivery support across major Nigerian cities."],
          ["Secure Payment", "Supports transfer, card payment and confirmed checkout."],
          ["Easy Return Support", "Ask us about returns and exchanges at any time."],
        ].map(([title, text]) => <div key={title}>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#EDC58B]">{title}</h3>
          <p className="mt-3 text-sm leading-6 text-neutral-400">{text}</p>
        </div>)}
      </div>
    </section>
  </>;
}

function SaveForLater({ product }) {
  const wish = useContext(WishContext);
  const saved = wish.has(product.id);
  return <button type="button" aria-pressed={saved} onClick={() => wish.toggle(product)}
    className="mt-3 flex w-full items-center justify-center gap-2 border border-white/25 px-6 py-4 text-xs font-semibold uppercase tracking-[0.22em] text-neutral-200 transition hover:border-[#EDC58B] hover:text-[#EDC58B]">
    <Heart size={14} className={saved ? "fill-[#EDC58B] text-[#EDC58B]" : ""} /> {saved ? "Saved to wishlist" : "Add to wishlist"}
  </button>;
}

// The WhatsApp mark, drawn in the colour of the text around it.
const WhatsAppIcon = ({ size = 16 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
</svg>;

export function ProductView({ products, productId, onAddToCart, onTryChatbot, onReviewed, whatsapp = "" }) {
  const index = products.findIndex((p) => String(p.id) === String(productId));
  const product = products[index];
  const [quantity, setQuantity] = useState(1);
  const [size, setSize] = useState(null);
  const [color, setColor] = useState(null);
  const [reminder, setReminder] = useState("");
  const [zoomed, setZoomed] = useState(null);  // Which side-by-side photo is shown large.
  const previous = products[(index - 1 + products.length) % products.length];
  const next = products[(index + 1) % products.length];

  const sizes = product?.sizes || [];
  const colors = product?.colors || [];
  // A piece that comes in one size or one colour has it chosen already.
  useEffect(() => {
    setQuantity(1); setReminder(""); setZoomed(null);
    setSize(sizes.length === 1 ? sizes[0] : null);
    setColor(colors.length === 1 ? colors[0] : null);
    window.scrollTo(0, 0);
  }, [productId, sizes.join("|"), colors.join("|")]);
  const add = () => {
    const missing = [sizes.length > 0 && !size && "size", colors.length > 0 && !color && "colour"].filter(Boolean);
    if (missing.length) { setReminder(`Choose a ${missing.join(" and a ")} first.`); return; }
    setReminder("");
    onAddToCart(product, quantity, size, color);
  };
  // The message a customer sends the shop on WhatsApp: the piece, their choices and a link back to it.
  const orderMessage = () => [
    "Hello Shemar Collections, I would like to order:",
    `*${product.name}* (${product.price})`,
    size && `Size: ${size}`,
    color && `Colour: ${color}`,
    `Quantity: ${quantity}`,
    `${window.location.origin}/#product-${product.id}`,
  ].filter(Boolean).join("\n");
  const orderOnWhatsApp = (event) => {
    const missing = [sizes.length > 0 && !size && "size", colors.length > 0 && !color && "colour"].filter(Boolean);
    if (missing.length) { event.preventDefault(); setReminder(`Choose a ${missing.join(" and a ")} first.`); return; }
    setReminder("");
  };
  // How many of the chosen size and colour are left; null until both are chosen, or when not counted.
  const chosenAll = (!sizes.length || size) && (!colors.length || color);
  const left = product && chosenAll ? stockLeft(product, size, color) : null;
  const most = Math.min(20, left ?? 20);
  useEffect(() => { setQuantity((q) => Math.max(1, Math.min(q, most))); }, [most]);
  // A size is gone when no colour of it is left (or not the colour already chosen); same for colours.
  const gone = (label, option) => (label === "Size"
    ? (color ? [color] : colors.length ? colors : [null]).every((c) => stockLeft(product, option, c) === 0)
    : (size ? [size] : sizes.length ? sizes : [null]).every((s) => stockLeft(product, s, option) === 0));
  const chooser = (label, options, chosen, choose) => options.length > 0 && <div className="mt-6">
    <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">{label}{chosen && <span className="text-neutral-200"> · {chosen}</span>}</p>
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((option) => {
        const none = gone(label, option);
        return <button key={option} type="button" aria-pressed={chosen === option} disabled={none && chosen !== option}
          aria-label={none ? `${option}, sold out` : undefined} title={none ? "Sold out" : undefined}
          onClick={() => { choose(option); setReminder(""); }}
          className={`min-w-[44px] border px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition ${chosen === option ? "border-[#EDC58B] bg-[#EDC58B] text-black" : none ? "border-white/10 text-neutral-600 line-through" : "border-white/25 text-neutral-200 hover:border-[#EDC58B] hover:text-[#EDC58B]"}`}>
          {option}
        </button>;
      })}
    </div>
  </div>;
  useEffect(() => {
    if (!product) return undefined;
    const onKey = (event) => {
      if (event.target.closest?.("input, textarea")) return;
      if (zoomed !== null) { if (event.key === "Escape") setZoomed(null); return; }
      if (event.key === "ArrowLeft") window.location.hash = `#product-${previous.id}`;
      if (event.key === "ArrowRight") window.location.hash = `#product-${next.id}`;
      if (event.key === "Escape") window.location.hash = "#products";
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [product, previous, next, zoomed]);

  if (!product) {
    return <section className="flex min-h-[70vh] flex-col items-center justify-center px-5 text-center">
      <p className="text-sm text-neutral-400">This piece is no longer in the collection.</p>
      <a href="#products" className="mt-5 border-b border-[#EDC58B] pb-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#EDC58B]">Back to the collection</a>
    </section>;
  }
  const soldOut = isSoldOut(product) || left === 0;
  // Every photo of the piece, to lay side by side under it.
  const photos = [[product.image, "Front"], [product.image_back, "Back"], ...(product.gallery || []).map((src, n) => [src, `View ${n + 1}`])].filter(([src]) => src);
  const others = products.filter((p) => p.id !== product.id);
  // Related pieces: the same category first, then the nearest in price, with sold-out pieces last.
  const sameKind = others.some((p) => p.category === product.category);
  const near = (p) => Math.abs((p.price_kobo || 0) - (product.price_kobo || 0));
  const related = [...others].sort((x, y) =>
    (isSoldOut(x) - isSoldOut(y)) || ((y.category === product.category) - (x.category === product.category)) || (near(x) - near(y))).slice(0, 6);

  return <>
    <section className="relative px-5 pb-16 pt-8 sm:px-8">
      <a href="#products" className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-400 transition hover:text-[#EDC58B]">
        <ArrowLeft size={14} /> The collection
      </a>
      <a href={`#product-${previous.id}`} aria-label={`Previous piece: ${previous.name}`} className="shemar-rail-arrow shemar-view-arrow left-3 sm:left-6"><ArrowLeft size={16} /></a>
      <a href={`#product-${next.id}`} aria-label={`Next piece: ${next.name}`} className="shemar-rail-arrow shemar-view-arrow right-3 sm:right-6"><ArrowRight size={16} /></a>

      <div className="mx-auto mt-4 grid max-w-6xl items-center gap-10 lg:grid-cols-[1fr_minmax(300px,440px)_1fr]">
        <motion.div key={`about-${product.id}`} className="order-2 lg:order-1" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 0.15 }}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#EDC58B]">{product.category}</p>
          <h2 className="shemar-display mt-3 text-4xl font-medium leading-tight text-[#FBF5E9] sm:text-5xl">{product.name}</h2>
          {product.description && <div className="shemar-about mt-5 max-w-md text-sm leading-7 text-neutral-300">
            {product.description.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </div>}
          <ul className="mt-6 space-y-2 text-sm leading-6 text-neutral-400">
            <li>Shemar Collections</li>
            {product.rating != null && product.review_count > 0 && <li><a href="#reviews" onClick={(event) => { event.preventDefault(); document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" }); }}
              className="flex items-center gap-1.5 hover:text-[#EDC58B]"><Star size={13} className="fill-[#EDC58B] text-[#EDC58B]" /> {product.rating} · {product.review_count} {product.review_count === 1 ? "review" : "reviews"}</a></li>}
            <li>{soldOut ? "Currently out of stock" : "In stock"}</li>
            <li>Delivery is charged separately</li>
          </ul>
        </motion.div>

        <motion.div key={`piece-${product.id}`} className="shemar-stage order-1 lg:order-2"
          initial={{ opacity: 0, scale: 0.86, y: -24 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}>
          <Hook />
          <Turntable product={product} />
          <span className="shemar-tag" aria-hidden="true">{product.price}</span>
        </motion.div>

        <motion.div key={`buy-${product.id}`} className="order-3" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 0.15 }}>
          <p className="text-3xl font-semibold text-[#EDC58B]">{product.price}</p>
          {!product.image && <p className="mt-2 text-[11px] uppercase tracking-[0.2em] text-neutral-500">Photo coming soon</p>}
          {chooser("Size", sizes, size, setSize)}
          {chooser("Colour", colors, color, setColor)}
          <div className="mt-6 flex items-center gap-3">
            <span className="text-xs uppercase tracking-[0.2em] text-neutral-500">Quantity</span>
            <button type="button" aria-label="One less" disabled={quantity <= 1} onClick={() => setQuantity((q) => q - 1)} className="rounded-full border border-white/20 p-2 disabled:opacity-40"><Minus size={13} /></button>
            <span className="w-6 text-center text-sm" aria-live="polite">{quantity}</span>
            <button type="button" aria-label="One more" disabled={quantity >= most} onClick={() => setQuantity((q) => q + 1)} className="rounded-full border border-white/20 p-2 disabled:opacity-40"><Plus size={13} /></button>
            {left !== null && left > 0 && left <= 5 && <span className="text-xs text-[#F7E0AA]">Only {left} left</span>}
          </div>
          {reminder && <p role="alert" className="mt-4 text-xs text-red-300">{reminder}</p>}
          <button type="button" disabled={soldOut} onClick={add}
            className="mt-6 w-full bg-[#EDC58B] px-6 py-4 text-xs font-bold uppercase tracking-[0.22em] text-black transition hover:bg-[#F7E0AA] disabled:opacity-50">
            {left === 0 && !isSoldOut(product) ? "Sold out in this choice" : soldOut ? "Out of stock" : "Add to cart"}
          </button>
          {whatsapp && !soldOut && <a href={whatsappLink(whatsapp, orderMessage())} target="_blank" rel="noopener noreferrer" onClick={orderOnWhatsApp}
            className="shemar-whatsapp mt-3 flex w-full items-center justify-center gap-2.5 border border-[#25D366]/70 px-6 py-4 text-xs font-bold uppercase tracking-[0.22em] text-[#25D366] transition hover:bg-[#25D366] hover:text-black">
            <WhatsAppIcon /> Order on WhatsApp
          </a>}
          <a href="#checkout" className="mt-3 block w-full border border-white/25 px-6 py-4 text-center text-xs font-semibold uppercase tracking-[0.22em] text-neutral-200 transition hover:border-[#EDC58B] hover:text-[#EDC58B]">View cart</a>
          <SaveForLater product={product} />
          <button type="button" onClick={onTryChatbot} className="mt-5 text-xs text-neutral-400 underline underline-offset-4 hover:text-[#EDC58B]">Ask about this piece</button>
        </motion.div>
      </div>
    </section>

    {photos.length > 1 && <section className="border-t border-white/10 px-5 py-14 sm:px-8" aria-label="Photos side by side">
      <p className="mx-auto max-w-6xl text-[11px] font-semibold uppercase tracking-[0.35em] text-[#EDC58B]">Side by side</p>
      <div className="shemar-sides mx-auto mt-8 max-w-6xl">
        {photos.map(([src, label], index) => <button key={src + index} type="button" className="shemar-side" onClick={() => setZoomed(index)} aria-label={`${label} view, enlarge`}>
          <img src={src} alt={`${product.name}, ${label.toLowerCase()} view`} loading="lazy" draggable={false} />
          <span>{label}</span>
        </button>)}
      </div>
    </section>}
    {zoomed !== null && photos[zoomed] && <div className="shemar-zoom" role="dialog" aria-modal="true" aria-label={`${product.name}, ${photos[zoomed][1]} view`} onClick={() => setZoomed(null)}>
      <img src={photos[zoomed][0]} alt="" onClick={(event) => event.stopPropagation()} />
      <button type="button" autoFocus aria-label="Close" className="shemar-rail-arrow" style={{ top: 16, right: 16 }} onClick={() => setZoomed(null)}><X size={16} /></button>
      {photos.length > 1 && <>
        <button type="button" aria-label="Previous photo" className="shemar-rail-arrow" style={{ top: "calc(50% - 20px)", left: 16 }} onClick={(event) => { event.stopPropagation(); setZoomed((zoomed - 1 + photos.length) % photos.length); }}><ArrowLeft size={16} /></button>
        <button type="button" aria-label="Next photo" className="shemar-rail-arrow" style={{ top: "calc(50% - 20px)", right: 16 }} onClick={(event) => { event.stopPropagation(); setZoomed((zoomed + 1) % photos.length); }}><ArrowRight size={16} /></button>
      </>}
    </div>}

    {related.length > 0 && <section id="related" className="border-t border-white/10 py-14" aria-label="Related pieces">
      <div className="mx-auto flex max-w-6xl items-end justify-between gap-4 px-5 sm:px-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#EDC58B]">{sameKind ? "Related pieces" : "You may also like"}</p>
          <p className="mt-2 text-xs text-neutral-500">{sameKind ? `More from ${product.category}, and pieces that go with it` : "Other pieces from the collection"}</p>
        </div>
        <a href="#products" className="shrink-0 border-b border-[#EDC58B] pb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#EDC58B]">View all</a>
      </div>
      <div className="shemar-related mx-auto mt-8 max-w-6xl px-5 sm:px-8">
        {related.map((item) => <div key={item.id} className="shemar-related-slot"><Hung product={item} hook={false} /></div>)}
      </div>
    </section>}

    <Reviews product={product} onChanged={onReviewed} />

  </>;
}
