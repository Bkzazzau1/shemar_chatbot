import { motion } from "framer-motion";
import {
    Bot,
    BrainCircuit,
    ChevronDown,
    Crown,
    Gem,
    LayoutDashboard,
    Menu,
    MessageCircle,
    RotateCcw,
    Search,
    Send,
    ShieldCheck,
    ShoppingCart,
    ShoppingBag,
    Sparkles,
    Star,
    Truck,
    Trash2,
    UserRound,
    X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import dressImage from "./assets/product-dress.png";
import handbagImage from "./assets/product-handbag.png";
import heelsImage from "./assets/product-heels.png";
import Admin from "./Admin.jsx";
import Checkout from "./Checkout.jsx";
import { api, chatSessionId, formatNaira } from "./api.js";
import { answerCustomer } from "./chatEngine.js";
import { knowledgeBase } from "./knowledgeBase.js";

function Button({ children, className = "", size, variant, ...props }) {
  return (
    <button
      className={`px-4 py-2 rounded-xl font-medium transition ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

function Card({ children, className = "" }) {
  return <div className={className}>{children}</div>;
}

function CardContent({ children, className = "" }) {
  return <div className={className}>{children}</div>;
}

// Shown until the server's catalogue loads, and if it cannot be reached.
const seedProducts = [
  {
    id: 1,
    name: "Luxury Black Evening Dress",
    category: "Fashion Dress",
    price: "₦58,000",
    rating: 4.9,
    image: dressImage,
  },
  {
    id: 2,
    name: "Gold Pattern Silk Scarf",
    category: "Scarf",
    price: "₦18,500",
    rating: 4.8,
    image: null,
  },
  {
    id: 3,
    name: "Elegant Ladies Handbag",
    category: "Bags",
    price: "₦45,000",
    rating: 4.9,
    image: handbagImage,
  },
  {
    id: 4,
    name: "Premium Ankara Gown",
    category: "Gowns",
    price: "₦38,000",
    rating: 4.7,
    image: dressImage,
  },
  {
    id: 5,
    name: "Classy Women Abaya Set",
    category: "Abaya",
    price: "₦52,000",
    rating: 4.9,
    image: null,
  },
  {
    id: 6,
    name: "Royal Ladies Kaftan",
    category: "Kaftan",
    price: "₦48,500",
    rating: 4.8,
    image: null,
  },
  {
    id: 7,
    name: "Corporate Women Blazer",
    category: "Corporate Wear",
    price: "₦42,000",
    rating: 4.6,
    image: null,
  },
  {
    id: 8,
    name: "Luxury Women Heels",
    category: "Shoes",
    price: "₦39,000",
    rating: 4.7,
    image: heelsImage,
  },
  {
    id: 9,
    name: "Gold Fashion Jewelry Set",
    category: "Accessories",
    price: "₦25,000",
    rating: 4.8,
    image: null,
  },
];



function Header({ cartCount, page, onTryChatbot }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="shemar-header sticky top-0 z-40 border-b border-[#D4AF37]/20 bg-black/90 text-white backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37] shadow-lg shadow-[#D4AF37]/10">
            <Crown size={23} />
          </div>

          <div className="min-w-0">
            <h1 className="truncate text-xl font-black tracking-tight text-white">
              Shemar Collection
            </h1>
            <p className="truncate text-xs text-[#D4AF37]">
              Premium fashion • Thoughtful service
            </p>
          </div>
        </div>

        <nav className="hidden items-center gap-7 text-sm font-medium text-neutral-300 md:flex">
          <a href="#home" className="hover:text-[#D4AF37]">
            Home
          </a>
          <a href="#products" className="hover:text-[#D4AF37]">
            Products
          </a>
          <button type="button" onClick={onTryChatbot} className="hover:text-[#D4AF37]">
            Support
          </button>
          <a href="#admin" className={page === "admin" ? "text-[#D4AF37]" : "hover:text-[#D4AF37]"}>
            Admin
          </a>
        </nav>

        <Button
          onClick={() => { if (page !== "store") window.location.hash = "#products"; else document.querySelector("#products")?.scrollIntoView({ behavior: "smooth" }); }}
          className="hidden items-center gap-2 rounded-full bg-[#D4AF37] px-5 text-black shadow-lg shadow-[#D4AF37]/10 transition hover:bg-[#f0cc5a] md:inline-flex"
        >
          <ShoppingCart size={17} /> Shop Premium
        </Button>

        <a href="#checkout" aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
          className="ml-auto flex shrink-0 items-center gap-2 rounded-full border border-[#D4AF37]/40 px-3 py-2.5 text-sm font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37]/10 sm:px-4 md:ml-0">
          <ShoppingBag size={17} /> <span className="hidden sm:inline">Cart</span>
          {cartCount > 0 && (
            <span className="rounded-full bg-[#D4AF37] px-2 py-0.5 text-xs text-black">{cartCount}</span>
          )}
        </a>

        <button aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} className="shrink-0 rounded-xl border border-[#D4AF37]/25 p-2 text-[#D4AF37] md:hidden" onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#D4AF37]/20 bg-black px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-neutral-300">
            <a href="#home" onClick={() => setOpen(false)}>Home</a>
            <a href="#products" onClick={() => setOpen(false)}>Products</a>
            <button type="button" className="text-left" onClick={() => { setOpen(false); onTryChatbot(); }}>Support</button>
            <a href="#checkout" onClick={() => setOpen(false)}>Cart</a>
            <a href="#admin" onClick={() => setOpen(false)}>Admin</a>
          </div>
        </div>
      )}
    </header>
  );
}

function Hero({ products, onTryChatbot, onAddToCart }) {
  return (
    <section id="home" className="relative overflow-hidden bg-black text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,#D4AF3725,transparent_35%),radial-gradient(circle_at_bottom_left,#ffffff12,transparent_35%)]" />
      <div className="absolute left-0 top-0 h-full w-full bg-[linear-gradient(135deg,rgba(212,175,55,0.08),transparent,rgba(212,175,55,0.05))]" />

      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 md:items-center md:py-24">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-2 text-sm text-[#D4AF37]">
            <Sparkles size={16} />
            Customer Service Chatbot Demonstration
          </p>

          <h2 className="shemar-display max-w-2xl text-5xl font-medium leading-[1.08] tracking-tight text-[#FBF5E9] sm:text-6xl lg:text-7xl">
            A little luxury. <span className="text-[#D4AF37]">Every day.</span>
          </h2>

          <p className="mt-6 max-w-xl text-base leading-8 text-neutral-300">
            Explore a thoughtfully curated collection of women’s fashion. Browse the pieces you love and experience our interactive customer support demonstration for delivery, payments, returns and more.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              onClick={() => document.querySelector("#products")?.scrollIntoView()}
              className="rounded-2xl bg-[#D4AF37] px-6 text-black shadow-lg shadow-[#D4AF37]/20 hover:bg-[#f0cc5a]"
            >
              Explore Collection
            </Button>

            <Button
              onClick={onTryChatbot}
              className="rounded-2xl border border-[#D4AF37]/40 bg-transparent px-6 text-[#D4AF37] hover:bg-[#D4AF37]/10"
            >
              Try Chatbot
            </Button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <Card className="rounded-[2rem] border border-[#D4AF37]/25 bg-white/5 p-4 shadow-2xl shadow-[#D4AF37]/10 backdrop-blur-xl">
            <CardContent className="p-0">
              <div className="rounded-[1.5rem] border border-[#D4AF37]/20 bg-gradient-to-br from-[#15110A] to-black p-5 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[#D4AF37]">Featured Product</p>
                    <h3 className="mt-1 text-2xl font-bold">
                      Luxury Black Evening Dress
                    </h3>
                  </div>

                  <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3 text-[#D4AF37]">
                    <Gem />
                  </div>
                </div>

                <div className="mt-6 h-56 overflow-hidden rounded-[1.5rem] border border-[#D4AF37]/20 bg-black">
                  <img
                    src={dressImage}
                    alt="Luxury Black Evening Dress"
                    className="h-full w-full object-cover object-center"
                  />
                </div>

                <div className="mt-5 flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-black text-[#D4AF37]">
                      ₦58,000
                    </p>
                    <p className="flex items-center gap-1 text-sm text-neutral-300">
                      <Star
                        size={15}
                        className="fill-[#D4AF37] text-[#D4AF37]"
                      />{" "}
                      4.9 rating
                    </p>
                  </div>

                  <Button
                    onClick={() => onAddToCart(products[0])}
                    className="rounded-2xl bg-[#D4AF37] text-black hover:bg-[#f0cc5a]"
                  >
                    Add to Cart
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}

function ServiceHighlights() {
  const items = [
    {
      icon: Truck,
      title: "Nationwide Delivery",
      text: "Fast delivery support across major Nigerian cities.",
    },
    {
      icon: ShieldCheck,
      title: "Secure Payment",
      text: "Supports transfer, card payment and confirmed checkout.",
    },
    {
      icon: RotateCcw,
      title: "Easy Return Support",
      text: "Customers can ask about return and exchange policy.",
    },
  ];

  return (
    <section className="bg-[#070707] py-10">
      <div className="mx-auto grid max-w-7xl gap-4 px-4 md:grid-cols-3">
        {items.map((item) => (
          <Card
            key={item.title}
            className="rounded-3xl border border-[#D4AF37]/20 bg-[#111111] shadow-lg shadow-black/40"
          >
            <CardContent className="flex gap-4 p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D4AF37] text-black">
                <item.icon size={22} />
              </div>
              <div>
                <h3 className="font-bold text-white">{item.title}</h3>
                <p className="mt-1 text-sm leading-6 text-neutral-400">
                  {item.text}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

function Products({ products, onAddToCart }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const categories = ["All", ...new Set(products.map((product) => product.category))];

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) =>
      (category === "All" || product.category === category) &&
      `${product.name} ${product.category}`.toLowerCase().includes(term)
    );
  }, [query, category]);

  return (
    <section id="products" className="shemar-products relative overflow-hidden bg-[#080807] px-4 py-16 text-white sm:px-6 md:py-24">
      <div className="pointer-events-none absolute left-[-10rem] top-32 h-96 w-96 rounded-full bg-[#D4AF37]/5 blur-[100px]" />
      <div className="relative mx-auto max-w-7xl">
        <div className="mb-9 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="shemar-eyebrow flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-[#D4AF37]">
              <span className="h-px w-8 bg-[#D4AF37]" /> Curated by Shemar
            </p>
            <h2 className="shemar-display mt-3 text-4xl font-semibold leading-tight text-[#F7F2E8] sm:text-5xl">
              The Collection<span className="text-[#D4AF37]">.</span>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-[#A8A49B] sm:text-base">
              Beautifully considered pieces for everyday elegance and unforgettable occasions.
            </p>
          </div>
          <label className="flex w-full items-center gap-3 rounded-2xl border border-[#D4AF37]/25 bg-[#171613] px-4 py-3.5 text-[#D4AF37] shadow-lg shadow-black/20 focus-within:border-[#D4AF37]/70 lg:max-w-sm">
            <Search size={18} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the collection..." aria-label="Search products"
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-[#928E85]" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-[#BDB6A5] hover:text-white"><X size={16} /></button>}
          </label>
        </div>

        <div className="shemar-filters mb-7 flex items-center gap-2 overflow-x-auto pb-3" role="group" aria-label="Product categories">
          {categories.map((item) => (
            <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}
              className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                category === item
                  ? "border-[#D4AF37] bg-[#D4AF37] text-[#17130B] shadow-md shadow-[#D4AF37]/10"
                  : "border-white/15 bg-white/[0.035] text-[#BBB5A9] hover:border-[#D4AF37]/50 hover:text-[#F5DF9B]"
              }`}>
              {item === "All" ? "All pieces" : item}
            </button>
          ))}
        </div>
        <div className="mb-5 flex items-center justify-between gap-3 border-b border-white/10 pb-4 text-xs text-[#A8A49B]">
          <span>{filtered.length} {filtered.length === 1 ? "piece" : "pieces"} in view</span>
          <span className="hidden sm:inline">The Shemar edit · Demonstration catalogue</span>
        </div>

        {filtered.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:gap-6">
            {filtered.map((product, index) => (
              <article key={product.id}
                className="shemar-product-card group flex min-w-0 flex-col overflow-hidden rounded-[1.6rem] border border-[#E0C879]/15 bg-[#131210] transition-all duration-300 hover:-translate-y-1 hover:border-[#D4AF37]/55 hover:shadow-[0_25px_60px_-35px_rgba(212,175,55,.4)]">
                <div className="shemar-product-image relative aspect-[5/4] overflow-hidden bg-[#211C17]">
                  {product.image ? (
                    <img src={product.image} alt={product.name} loading={index > 2 ? "lazy" : "eager"}
                      className="h-full w-full object-cover object-center transition duration-700 group-hover:scale-[1.07]" />
                  ) : (
                    <div className="shemar-product-placeholder flex h-full flex-col items-center justify-center gap-3 px-6 text-center"
                      aria-label={`Image not yet available for ${product.name}`}>
                      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#D4AF37]/30 bg-black/30 text-[#D4AF37]">
                        <Gem size={26} strokeWidth={1.2} />
                      </div>
                      <span className="shemar-display text-2xl text-[#F4E7C9]">{product.category}</span>
                      <span className="text-[10px] uppercase tracking-[.25em] text-[#BEAA7A]">Photo coming soon</span>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
                  <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-black/65 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#F7E7B8] backdrop-blur-sm">
                    {product.category}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="shemar-display text-[1.45rem] font-semibold leading-snug text-[#F6F2EA] sm:text-[1.65rem]">{product.name}</h3>
                    <span className="mt-1 flex shrink-0 items-center gap-1 text-xs text-[#D7C18A]" title="Sample catalogue rating">
                      <Star size={13} fill="currentColor" />{product.rating}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#9E998F]">Shemar Collection · Fashion edit</p>
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#D4AF37]/15 pt-4" style={{ marginTop: "1.6rem" }}>
                    <div>
                      <p className="text-[10px] uppercase tracking-[.16em] text-[#9E998F]">Price</p>
                      <p className="mt-0.5 text-xl font-bold tracking-tight text-[#F1D37E]">{product.price}</p>
                    </div>
                    <button type="button" onClick={() => onAddToCart(product)} disabled={product.in_stock === false}
                      aria-label={product.in_stock === false ? `${product.name} is out of stock` : `Add ${product.name} to cart`}
                      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#D4AF37] px-4 py-3 text-xs font-semibold text-[#18130A] shadow-lg shadow-black/20 transition hover:bg-[#F0D681] active:scale-95 sm:px-5 sm:text-sm">
                      <ShoppingBag size={16} /> {product.in_stock === false ? "Out of stock" : "Add to cart"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-[1.5rem] border border-dashed border-[#D4AF37]/25 bg-[#14120F] px-6 py-16 text-center">
            <Search size={30} className="text-[#D4AF37]" />
            <h3 className="shemar-display text-2xl text-white">No matching pieces</h3>
            <p className="text-sm text-[#AFA99E]">Try another search or browse the full collection.</p>
            <button type="button" onClick={() => { setQuery(""); setCategory("All"); }} className="mt-2 rounded-full border border-[#D4AF37]/40 px-5 py-2 text-sm text-[#F3D579] hover:bg-[#D4AF37]/10">View all pieces</button>
          </div>
        )}
      </div>
    </section>
  );
}

const productImages = { dress: dressImage, handbag: handbagImage, heels: heelsImage };

const welcomeMessage = {
  sender: "bot",
  text: "Hello! Welcome to Shemar Collection. Looking for a style, checking delivery, or need help with an order? Tell me what you need, or choose a question below.",
  intent: "greeting",
};

function ChatbotWidget({ open, setOpen, faqs, products }) {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([welcomeMessage]);
  const [typing, setTyping] = useState(false);
  const [showSamples, setShowSamples] = useState(false);
  const [rated, setRated] = useState([]);
  const [escalated, setEscalated] = useState([]);
  const [conversationFinished, setConversationFinished] = useState(false);
  // The conversation whose support request is waiting for the customer's contact details.
  const [contactFor, setContactFor] = useState(null);
  const [contact, setContact] = useState("");
  const savedOnServer = (recordId) => typeof recordId === "number";
  const requestSupport = (reply) => {
    if (savedOnServer(reply.recordId)) {
      api.escalate({ conversation_id: reply.recordId, session_id: chatSessionId(), contact: contact.trim() || null })
        .catch(() => setEscalated((current) => current.filter((id) => id !== reply.recordId)));
    }
    setEscalated((current) => [...current, reply.recordId]);
    setContactFor(null);
    setContact("");
  };

  const lastMessage = messages[messages.length - 1];
  const latestReply = !typing && lastMessage?.sender === "bot" && lastMessage.recordId ? lastMessage : null;
  const messagesEndRef = useRef(null);

  const sampleMessages = [
    "What products do you sell?",
    "How much is the black evening dress?",
    "Is the handbag in stock?",
    "Do you have a size guide?",
    "What colours are available?",
    "Do you deliver to Kano?",
    "How much is delivery to Abuja?",
    "How long does delivery take?",
    "Can I change my delivery address?",
    "Do you ship outside Nigeria?",
    "How do I place an order?",
    "How do I track my order?",
    "Can I cancel my order?",
    "Can I collect my order?",
    "Can I pay on delivery?",
    "How do I confirm my payment?",
    "What if I receive the wrong item?",
    "My dress arrived damaged",
    "What is your return policy?",
    "Can I exchange my size?",
    "Do you have discounts?",
    "Can you gift wrap an item?",
    "Do you make custom outfits?",
    "What are your business hours?",
    "What information does this demo store?",
    "Can I speak to a person?",
    "My order is late",
    "One item is missing from my order",
    "Where is my refund?",
    "Can I pay in instalments?",
    "What is your last price?",
    "Do you have plus size dresses?",
    "Do you have modest wear?",
    "What goes with the black dress?",
    "How much is the jewelry set?",
    "Are you open on Sunday?",
    "Are you on Instagram?",
  ];


  const sendMessage = async (sampleMessage) => {
    if (typing) return;
    const cleanMessage = (
      typeof sampleMessage === "string" ? sampleMessage : message
    ).trim();
    if (!cleanMessage) return;

    const previousReply = [...messages].reverse().find(
      (item) => item.sender === "bot" && item.recordId
    );
    const prepared = answerCustomer(
      cleanMessage, faqs, { lastIntent: previousReply?.intent }, products
    );
    if (!prepared) return;

    setMessages((prev) => [...prev, { sender: "user", text: cleanMessage }]);
    setMessage("");
    setTyping(true);
    setShowSamples(false);
    setConversationFinished(false);
    setContactFor(null);

    // The server stores the exchange and, when AI answers are on, writes the reply.
    // If it cannot be reached the customer still gets the prepared answer.
    let reply = prepared.answer;
    let intent = prepared.intent;
    let recordId = `local-${Date.now()}`;
    try {
      const saved = await api.chat({
        session_id: chatSessionId(),
        question: cleanMessage.slice(0, 1000),
        prepared_answer: prepared.answer,
        prepared_intent: prepared.intent,
        history: messages
          .filter((item) => item.sender === "user" || item.recordId)
          .slice(-8)
          .map(({ sender, text }) => ({ sender, text: text.slice(0, 4000) })),
      });
      reply = saved.answer;
      intent = saved.intent;
      recordId = saved.id;
    } catch {
      await new Promise((resolve) => window.setTimeout(resolve, 400));
    }

    setMessages((prev) => [...prev, {
      sender: "bot",
      text: reply,
      intent,
      recordId,
      question: cleanMessage,
      suggestions: prepared.suggestions,
    }]);
    setTyping(false);
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing, open]);

  return (
    <div id="support" className="fixed bottom-4 right-3 z-50 sm:bottom-6 sm:right-6">
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="shemar-chat-shell flex flex-col overflow-hidden rounded-[1.6rem] border border-[#D4AF37]/40 bg-[#10100E] text-white shadow-[0_28px_90px_rgba(0,0,0,.65)]"
        >
          <div className="flex items-center justify-between border-b border-[#D4AF37]/20 bg-[#181611] px-4 py-4 text-white sm:px-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D4AF37] text-black shadow-md shadow-[#D4AF37]/10">
                <Bot size={21} />
              </div>

              <div>
                <h3 className="font-bold">Shemar Concierge</h3>
                <p className="text-xs text-[#D4AF37]">
                  Customer assistance
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => { setMessages([welcomeMessage]); setRated([]); setEscalated([]); setConversationFinished(false); }}
                className="rounded-full p-2 text-neutral-400 hover:bg-white/10 hover:text-[#D4AF37]"
                aria-label="Clear conversation"
                title="Clear conversation"
              >
                <Trash2 size={17} />
              </button>
              <button
                onClick={() => setOpen(false)}
                className="rounded-full p-2 hover:bg-white/10"
                aria-label="Close chatbot"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="shemar-chat-messages min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#100F0D] p-4 sm:p-5">
            {messages.map((item, index) => (
              <div
                key={index}
                className={`flex ${
                  item.sender === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                    item.sender === "user"
                      ? "bg-[#D4AF37] text-black"
                      : "border border-[#D4AF37]/20 bg-[#211F1A] text-[#F0EDE7]"
                  }`}
                >
                  <p>{item.text}</p>



                </div>
              </div>
            ))}
            {typing && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1 rounded-2xl border border-[#D4AF37]/20 bg-black px-4 py-3">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="h-2 w-2 rounded-full bg-[#D4AF37]"
                      animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                      transition={{ duration: 0.8, repeat: Infinity, delay: dot * 0.15 }}
                    />
                  ))}
                  <span className="ml-2 text-xs text-neutral-400">Assistant is typing</span>
                </div>
              </div>
            )}


            {latestReply && (
              <div className="space-y-3 rounded-2xl border border-[#D4AF37]/25 bg-[#1A1813] p-3.5" aria-label="Conversation options">
                {!conversationFinished && (
                  <>
                    <p className="text-[11px] font-semibold tracking-wide text-[#D4AF37]">You can also ask</p>
                    <div className="flex flex-wrap gap-2">
                      {(latestReply.suggestions || []).slice(0, 3).map((suggestion) => (
                        <button type="button" key={suggestion} onClick={() => sendMessage(suggestion)}
                          className="rounded-full border border-[#D4AF37]/25 bg-[#D4AF37]/[0.06] px-3 py-2 text-left text-[11px] leading-4 text-[#F2E5C2] transition hover:border-[#D4AF37]/60 hover:bg-[#D4AF37]/15">
                          {suggestion}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2 border-t border-[#D4AF37]/20 pt-3">
                      <button type="button" onClick={() => setConversationFinished(true)}
                        className="rounded-lg bg-[#D4AF37] px-3 py-2 text-[11px] font-semibold text-[#1A160F] transition hover:bg-[#F0D681]">
                        Finish conversation
                      </button>
                      <button type="button" disabled={escalated.includes(latestReply.recordId) || contactFor === latestReply.recordId}
                        onClick={() => setContactFor(latestReply.recordId)}
                        className="rounded-lg border border-white/25 px-3 py-2 text-[11px] font-medium text-[#F3F0E7] transition hover:border-[#D4AF37]/60 disabled:cursor-default disabled:opacity-60">
                        {escalated.includes(latestReply.recordId) ? "Support request sent" : "Request human support"}
                      </button>
                    </div>
                    {contactFor === latestReply.recordId && (
                      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); requestSupport(latestReply); }}>
                        <input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={160} autoFocus
                          placeholder="Phone or email so we can reach you" aria-label="Phone or email so we can reach you"
                          className="min-w-0 flex-1 rounded-lg border border-[#D4AF37]/30 bg-[#0B0A09] px-3 py-2 text-[11px] text-white outline-none placeholder:text-neutral-500 focus:border-[#D4AF37]" />
                        <button type="submit" disabled={contact.trim().length < 3}
                          className="rounded-lg bg-[#D4AF37] px-3 py-2 text-[11px] font-semibold text-[#1A160F] disabled:opacity-50">Send</button>
                      </form>
                    )}
                    {escalated.includes(latestReply.recordId) && (
                      <p className="text-[10px] leading-4 text-[#AFA996]">Your request has been passed to the Shemar team, who will contact you.</p>
                    )}
                  </>
                )}
                {conversationFinished && (
                  <div className="space-y-3" aria-label="End-of-conversation feedback">
                    <p className="text-sm font-semibold text-[#F4E5BD]">Thank you for chatting with Shemar!</p>
                    <p className="text-xs leading-5 text-[#B6AD96]">
                      {rated.includes(latestReply.recordId)
                        ? "Thank you, your feedback has been recorded."
                        : "Before you go, was the conversation helpful?"}
                    </p>
                    {!rated.includes(latestReply.recordId) && (
                      <div className="flex flex-wrap gap-2">
                        {["Helpful", "Not helpful"].map((rating) => (
                          <button key={rating} type="button" onClick={() => {
                            if (savedOnServer(latestReply.recordId)) {
                              api.feedback({ conversation_id: latestReply.recordId, session_id: chatSessionId(), rating }).catch(() => {});
                            }
                            setRated((current) => [...current, latestReply.recordId]);
                          }} className="rounded-lg border border-[#D4AF37]/40 px-3 py-2 text-xs text-[#ECD28A] transition hover:bg-[#D4AF37]/15">
                            {rating === "Helpful" ? "👍 Helpful" : "👎 Not helpful"}
                          </button>
                        ))}
                      </div>
                    )}
                    <button type="button" onClick={() => {
                      setMessages([welcomeMessage]);
                      setRated([]);
                      setEscalated([]);
                      setConversationFinished(false);
                    }} className="text-[11px] font-semibold text-[#D4AF37] underline underline-offset-4">
                      Start a new conversation
                    </button>
                  </div>
                )}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-[#D4AF37]/20 bg-[#171510] p-3.5 sm:p-4">
            <button
              onClick={() => setShowSamples((value) => !value)}
              className="mb-3 flex w-full items-center justify-between text-xs text-[#D7C8A3] hover:text-[#D4AF37]"
            >
              Try a sample question
              <ChevronDown
                size={15}
                className={`transition ${showSamples ? "rotate-180" : ""}`}
              />
            </button>
            {showSamples && (
              <div className="mb-3 grid max-h-36 gap-2 overflow-y-auto sm:grid-cols-2">
                {sampleMessages.map((sample) => (
                  <button
                    key={sample}
                    onClick={() => sendMessage(sample)}
                    disabled={typing}
                    className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-2 text-left text-[11px] text-[#D4AF37] transition hover:bg-[#D4AF37]/20 disabled:opacity-50"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 rounded-2xl border border-[#D4AF37]/30 bg-[#0B0A09] px-3 py-2.5 focus-within:border-[#D4AF37]">
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                placeholder="How can we help you?"
                className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-neutral-500"
              />

              <Button
                onClick={sendMessage}
                disabled={typing}
                size="icon"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D4AF37] text-black transition hover:bg-[#F0D681]"
              >
                <Send size={17} />
              </Button>
            </div>
          </div>
        </motion.div>
      )}

      {!open && (
        <Button
          onClick={() => setOpen(true)}
          className="shemar-chat-launch flex h-14 items-center gap-2 rounded-full border border-[#F5DA81]/40 bg-[#D4AF37] px-5 text-sm font-semibold text-black shadow-[0_10px_35px_rgba(212,175,55,.25)] transition hover:-translate-y-1 hover:bg-[#F1D780]"
        >
          <MessageCircle size={20} /> Chat with us
        </Button>
      )}
    </div>
  );
}

function HowItWorks() {
  const steps = [
    { title: "Customer Question", text: "The customer enters a support request.", icon: MessageCircle },
    { title: "Text Processing", text: "The message is normalized for analysis.", icon: BrainCircuit },
    { title: "Intent Detection", text: "The demo identifies the closest customer-service intent.", icon: Search },
    { title: "Knowledge Matching", text: "The intent is matched with the prepared knowledge base.", icon: LayoutDashboard },
    { title: "Helpful Response", text: "A suitable customer-service answer is displayed.", icon: Bot },
  ];

  return (
    <section id="how-it-works" className="border-y border-[#D4AF37]/15 bg-black px-4 py-16 text-white">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-[#D4AF37]">System Process</p>
          <h2 className="mt-2 text-3xl font-black md:text-4xl">How the chatbot works</h2>
          <p className="mt-4 leading-7 text-neutral-400">
            The demonstration follows a transparent, keyword-based customer support workflow from question to response.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-5">
          {steps.map((step, index) => (
            <div key={step.title} className="relative rounded-3xl border border-[#D4AF37]/20 bg-[#111111] p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D4AF37] text-black">
                  <step.icon size={20} />
                </div>
                <span className="text-2xl font-black text-[#D4AF37]/30">0{index + 1}</span>
              </div>
              <h3 className="font-bold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-neutral-400">{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function ShemarCollectionChatbotDemo() {
  // Cart: product id -> quantity, kept in this browser between visits.
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem("shemar_cart") || "{}") || {}; } catch { return {}; }
  });
  useEffect(() => {
    try { localStorage.setItem("shemar_cart", JSON.stringify(cart)); } catch { /* The cart then lasts until the page is reloaded. */ }
  }, [cart]);
  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const setQuantity = (id, quantity) => setCart((current) => {
    const next = { ...current };
    if (quantity > 0) next[id] = Math.min(quantity, 20);
    else delete next[id];
    return next;
  });
  // Paystack sends the customer back to the site with ?reference=... in the address.
  const [paymentReference, setPaymentReference] = useState(
    () => new URLSearchParams(window.location.search).get("reference") || ""
  );
  const pageFromAddress = () => (
    window.location.hash === "#admin" ? "admin" : window.location.hash === "#checkout" ? "checkout" : "store"
  );
  const [chatOpen, setChatOpen] = useState(false);
  const [cartNotice, setCartNotice] = useState("");
  const [faqs, setFaqs] = useState(knowledgeBase);
  const [products, setProducts] = useState(() => seedProducts.map((product) => ({
    ...product, price_kobo: Number(product.price.replace(/[^0-9]/g, "")) * 100, in_stock: true,
  })));
  // The site keeps working on its built-in FAQs and catalogue when the server cannot be reached.
  const loadFaqs = () => api.faqs().then((rows) => rows.length && setFaqs(rows)).catch(() => {});
  const loadProducts = () => api.products().then((rows) => rows.length && setProducts(rows.map((row) => ({
    ...row,
    price: formatNaira(row.price_kobo),
    image: productImages[row.image] || (/^(https:\/\/|\/)/.test(row.image || "") ? row.image : null),
  })))).catch(() => {});
  useEffect(() => { loadFaqs(); loadProducts(); }, []);
  const [page, setPage] = useState(() => (paymentReference ? "checkout" : pageFromAddress()));
  useEffect(() => {
    const onHashChange = () => setPage(pageFromAddress());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  useEffect(() => {
    // The target section only exists after the page switch renders, so scroll once it has.
    const target = page === "store" && window.location.hash ? document.querySelector(window.location.hash) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [page]);
  const addToCart = (product) => {
    if (product.in_stock === false) return;
    setQuantity(product.id, (cart[product.id] || 0) + 1);
    setCartNotice(`${product.name} added to cart`);
    window.setTimeout(() => setCartNotice(""), 2200);
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <Header cartCount={cartCount} page={page} onTryChatbot={() => setChatOpen(true)} />
      {page === "admin" ? (
        <Admin onFaqsChanged={loadFaqs} onProductsChanged={loadProducts} />
      ) : page === "checkout" ? (
        <Checkout products={products} cart={cart} setQuantity={setQuantity} clearCart={() => setCart({})}
          paymentReference={paymentReference}
          onPaymentChecked={() => {
            // Drop ?reference=... so a reload does not check the same payment again.
            window.history.replaceState(null, "", window.location.pathname + "#checkout");
            setPaymentReference("");
          }} />
      ) : (
        <>
          <Hero products={products} onTryChatbot={() => setChatOpen(true)} onAddToCart={addToCart} />
          <ServiceHighlights />
          <Products products={products} onAddToCart={addToCart} />
          <HowItWorks />
        </>
      )}

      <footer className="border-t border-[#D4AF37]/20 bg-black px-4 py-10 text-center text-sm text-neutral-500">
        <p>
          © 2026 Shemar Collection. All rights reserved.
        </p>
      </footer>

      {cartNotice && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed left-1/2 top-24 z-[60] -translate-x-1/2 rounded-2xl border border-[#D4AF37]/30 bg-[#111111] px-5 py-3 text-sm text-white shadow-2xl"
        >
          <span className="mr-2 text-[#D4AF37]">✓</span>{cartNotice}
        </motion.div>
      )}
      <ChatbotWidget open={chatOpen} setOpen={setChatOpen} faqs={faqs} products={products} />
    </div>
  );
}
