import { motion } from "framer-motion";
import {
    Bot,
    BrainCircuit,
    ChevronDown,
    Crown,
    Gem,
    Heart,
    LayoutDashboard,
    Menu,
    MessageCircle,
    RotateCcw,
    Search,
    Send,
    ShieldCheck,
    ShoppingCart,
    ShoppingBag,
    Store,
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
import Account, { AccountContext } from "./Account.jsx";
import Admin from "./Admin.jsx";
import Checkout from "./Checkout.jsx";
import Track from "./Track.jsx";
import { Home, ProductView, WishContext, Wishlist } from "./Storefront.jsx";
import { api, cartKey, chatSessionId, formatNaira, optionsLabel, soldOut, stockLeft } from "./api.js";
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



function Header({ cartCount, wishCount, customer, page, onTryChatbot }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="shemar-header sticky top-0 z-40 border-b border-[#EDC58B]/20 bg-black/90 text-white backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 md:py-3.5">
        <a href="#home" className="flex min-w-0 flex-1 items-center gap-3 md:flex-none" aria-label="Shemar Collections, home">
          <img src="/logo-mark.png" alt="" width="48" height="48" className="shemar-logo h-11 w-11 shrink-0 md:h-12 md:w-12" />

          <div className="min-w-0">
            <h1 className="truncate text-lg font-black tracking-tight text-white min-[360px]:text-xl">
              Shemar Collections
            </h1>
            <p className="truncate text-xs text-[#EDC58B]">
              Premium fashion • Thoughtful service
            </p>
          </div>
        </a>

        <nav className="hidden items-center gap-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-300 md:flex">
          <a href="#home" className="hover:text-[#EDC58B]">
            Home
          </a>
          <a href="#products" className="hover:text-[#EDC58B]">
            Collection
          </a>
          <button type="button" onClick={onTryChatbot} className="uppercase tracking-[0.2em] hover:text-[#EDC58B]">
            Support
          </button>
          <a href="#track" className={page === "track" ? "text-[#EDC58B]" : "hover:text-[#EDC58B]"}>
            Track order
          </a>
        </nav>

        {/* Phones have these in the bar at the bottom of the screen instead. */}
        <div className="hidden shrink-0 items-center gap-2 md:flex">
        <a href="#wishlist" aria-label={`Wishlist, ${wishCount} ${wishCount === 1 ? "piece" : "pieces"}`}
          className={`relative flex shrink-0 items-center rounded-full border border-[#EDC58B]/40 p-2.5 text-[#EDC58B] transition hover:bg-[#EDC58B]/10 ${page === "wishlist" ? "bg-[#EDC58B]/15" : ""}`}>
          <Heart size={17} className={wishCount > 0 ? "fill-[#EDC58B]" : ""} />
          {wishCount > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#EDC58B] px-1.5 text-[10px] font-bold leading-4 text-black">{wishCount}</span>}
        </a>

        <a href="#account" aria-label={customer ? `Your account, signed in as ${customer.name}` : "Sign in or create an account"}
          className={`flex shrink-0 items-center gap-2 rounded-full border border-[#EDC58B]/40 p-2.5 text-sm font-semibold text-[#EDC58B] transition hover:bg-[#EDC58B]/10 lg:px-4 ${page === "account" ? "bg-[#EDC58B]/15" : ""}`}>
          <UserRound size={17} /> <span className="hidden max-w-[110px] truncate lg:inline">{customer ? customer.name.split(" ")[0] : "Sign in"}</span>
        </a>

        <a href="#checkout" aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
          className="flex shrink-0 items-center gap-2 rounded-full border border-[#EDC58B]/40 px-3 py-2.5 text-sm font-semibold text-[#EDC58B] transition hover:bg-[#EDC58B]/10 sm:px-4">
          <ShoppingBag size={17} /> <span className="hidden sm:inline">Cart</span>
          {cartCount > 0 && (
            <span className="rounded-full bg-[#EDC58B] px-2 py-0.5 text-xs text-black">{cartCount}</span>
          )}
        </a>
        </div>

        <button aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} className="shrink-0 rounded-xl border border-[#EDC58B]/25 p-2 text-[#EDC58B] md:hidden" onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#EDC58B]/20 bg-black px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-neutral-300">
            <a href="#home" onClick={() => setOpen(false)}>Home</a>
            <a href="#products" onClick={() => setOpen(false)}>Collection</a>
            <button type="button" className="text-left" onClick={() => { setOpen(false); onTryChatbot(); }}>Support</button>
            <a href="#track" onClick={() => setOpen(false)}>Track order</a>
          </div>
        </div>
      )}
    </header>
  );
}

// Phones: the things a shopper reaches for most, fixed at the bottom of the screen.
function TabBar({ cartCount, wishCount, customer, page, onTryChatbot }) {
  const tab = (active) => `relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${active ? "text-[#EDC58B]" : "text-neutral-400"}`;
  const badge = (count) => count > 0 && <span className="absolute left-1/2 top-1 ml-2 rounded-full bg-[#EDC58B] px-1.5 text-[10px] font-bold leading-4 text-black">{count}</span>;
  return <nav aria-label="Shop" className="shemar-tabbar fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#EDC58B]/25 bg-black/95 backdrop-blur-xl md:hidden">
    <a href="#products" className={tab(page === "store" || page === "product")} aria-current={page === "store" ? "page" : undefined}><Store size={20} />Shop</a>
    <a href="#wishlist" className={tab(page === "wishlist")} aria-label={`Wishlist, ${wishCount} ${wishCount === 1 ? "piece" : "pieces"}`}><Heart size={20} className={wishCount > 0 ? "fill-[#EDC58B] text-[#EDC58B]" : ""} />{badge(wishCount)}Wishlist</a>
    <button type="button" onClick={onTryChatbot} className={tab(false)}><MessageCircle size={20} />Chat</button>
    <a href="#checkout" className={tab(page === "checkout")} aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}><ShoppingBag size={20} />{badge(cartCount)}Cart</a>
    <a href="#account" className={tab(page === "account")} aria-label={customer ? `Your account, signed in as ${customer.name}` : "Sign in or create an account"}><UserRound size={20} />{customer ? "Account" : "Sign in"}</a>
  </nav>;
}

const productImages = { dress: dressImage, handbag: handbagImage, heels: heelsImage };

const welcomeMessage = {
  sender: "bot",
  text: "Hello! Welcome to Shemar Collections. Looking for a style, checking delivery, or need help with an order? Tell me what you need, or choose a question below.",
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
          className="shemar-chat-shell flex flex-col overflow-hidden rounded-[1.6rem] border border-[#EDC58B]/40 bg-[#10100E] text-white shadow-[0_28px_90px_rgba(0,0,0,.65)]"
        >
          <div className="flex items-center justify-between border-b border-[#EDC58B]/20 bg-[#181611] px-4 py-4 text-white sm:px-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EDC58B] text-black shadow-md shadow-[#EDC58B]/10">
                <Bot size={21} />
              </div>

              <div>
                <h3 className="font-bold">Shemar Concierge</h3>
                <p className="text-xs text-[#EDC58B]">
                  Customer assistance
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => { setMessages([welcomeMessage]); setRated([]); setEscalated([]); setConversationFinished(false); }}
                className="rounded-full p-2 text-neutral-400 hover:bg-white/10 hover:text-[#EDC58B]"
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
                      ? "bg-[#EDC58B] text-black"
                      : "border border-[#EDC58B]/20 bg-[#211F1A] text-[#F0EDE7]"
                  }`}
                >
                  <p>{item.text}</p>



                </div>
              </div>
            ))}
            {typing && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1 rounded-2xl border border-[#EDC58B]/20 bg-black px-4 py-3">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="h-2 w-2 rounded-full bg-[#EDC58B]"
                      animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                      transition={{ duration: 0.8, repeat: Infinity, delay: dot * 0.15 }}
                    />
                  ))}
                  <span className="ml-2 text-xs text-neutral-400">Assistant is typing</span>
                </div>
              </div>
            )}


            {latestReply && (
              <div className="space-y-3 rounded-2xl border border-[#EDC58B]/25 bg-[#1A1813] p-3.5" aria-label="Conversation options">
                {!conversationFinished && (
                  <>
                    <p className="text-[11px] font-semibold tracking-wide text-[#EDC58B]">You can also ask</p>
                    <div className="flex flex-wrap gap-2">
                      {(latestReply.suggestions || []).slice(0, 3).map((suggestion) => (
                        <button type="button" key={suggestion} onClick={() => sendMessage(suggestion)}
                          className="rounded-full border border-[#EDC58B]/25 bg-[#EDC58B]/[0.06] px-3 py-2 text-left text-[11px] leading-4 text-[#F2E5C2] transition hover:border-[#EDC58B]/60 hover:bg-[#EDC58B]/15">
                          {suggestion}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2 border-t border-[#EDC58B]/20 pt-3">
                      <button type="button" onClick={() => setConversationFinished(true)}
                        className="rounded-lg bg-[#EDC58B] px-3 py-2 text-[11px] font-semibold text-[#1A160F] transition hover:bg-[#F7E0AA]">
                        Finish conversation
                      </button>
                      <button type="button" disabled={escalated.includes(latestReply.recordId) || contactFor === latestReply.recordId}
                        onClick={() => setContactFor(latestReply.recordId)}
                        className="rounded-lg border border-white/25 px-3 py-2 text-[11px] font-medium text-[#F3F0E7] transition hover:border-[#EDC58B]/60 disabled:cursor-default disabled:opacity-60">
                        {escalated.includes(latestReply.recordId) ? "Support request sent" : "Request human support"}
                      </button>
                    </div>
                    {contactFor === latestReply.recordId && (
                      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); requestSupport(latestReply); }}>
                        <input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={160} autoFocus
                          placeholder="Phone or email so we can reach you" aria-label="Phone or email so we can reach you"
                          className="min-w-0 flex-1 rounded-lg border border-[#EDC58B]/30 bg-[#0B0A09] px-3 py-2 text-[11px] text-white outline-none placeholder:text-neutral-500 focus:border-[#EDC58B]" />
                        <button type="submit" disabled={contact.trim().length < 3}
                          className="rounded-lg bg-[#EDC58B] px-3 py-2 text-[11px] font-semibold text-[#1A160F] disabled:opacity-50">Send</button>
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
                          }} className="rounded-lg border border-[#EDC58B]/40 px-3 py-2 text-xs text-[#F0CE96] transition hover:bg-[#EDC58B]/15">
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
                    }} className="text-[11px] font-semibold text-[#EDC58B] underline underline-offset-4">
                      Start a new conversation
                    </button>
                  </div>
                )}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-[#EDC58B]/20 bg-[#171510] p-3.5 sm:p-4">
            <button
              onClick={() => setShowSamples((value) => !value)}
              className="mb-3 flex w-full items-center justify-between text-xs text-[#D7C8A3] hover:text-[#EDC58B]"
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
                    className="rounded-xl border border-[#EDC58B]/30 bg-[#EDC58B]/10 px-2 py-2 text-left text-[11px] text-[#EDC58B] transition hover:bg-[#EDC58B]/20 disabled:opacity-50"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 rounded-2xl border border-[#EDC58B]/30 bg-[#0B0A09] px-3 py-2.5 focus-within:border-[#EDC58B]">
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
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDC58B] text-black transition hover:bg-[#F7E0AA]"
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
          className="shemar-chat-launch hidden h-14 items-center md:flex gap-2 rounded-full border border-[#F7E0AA]/40 bg-[#EDC58B] px-5 text-sm font-semibold text-black shadow-[0_10px_35px_rgba(237,197,139,.25)] transition hover:-translate-y-1 hover:bg-[#F7E0AA]"
        >
          <MessageCircle size={20} /> Chat with us
        </Button>
      )}
    </div>
  );
}

// The admin has its own address. The same build is served there and shows only the admin.
const CONSOLE_URL = "https://console.shemar.store/";
const SHOP_URL = "https://shemar.store/";
const onConsole = window.location.hostname.startsWith("console.");
const onLiveShop = /^(www\.)?shemar\.store$/.test(window.location.hostname);

function ConsoleApp() {
  return (
    <div className="min-h-screen bg-black text-white">
      <header className="shemar-header border-b border-[#EDC58B]/20">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/logo-mark.png" alt="" width="48" height="48" className="shemar-logo h-12 w-12 shrink-0" />
            <div className="min-w-0">
              <h1 className="truncate text-xl font-black tracking-tight text-white">Shemar Collections</h1>
              <p className="truncate text-xs text-[#EDC58B]">Admin console</p>
            </div>
          </div>
          <a href={SHOP_URL} className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-300 hover:text-[#EDC58B]">View shop</a>
        </div>
      </header>
      <Admin shopUrl={SHOP_URL} onFaqsChanged={() => {}} onProductsChanged={() => {}} />
    </div>
  );
}

export default function App() {
  // An old link to the shop's #admin goes to the console.
  if (onLiveShop && window.location.hash === "#admin") window.location.replace(CONSOLE_URL);
  return onConsole ? <ConsoleApp /> : <Shop />;
}

function Shop() {
  // Cart: line key (see cartKey) -> quantity, kept in this browser between visits.
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem("shemar_cart") || "{}") || {}; } catch { return {}; }
  });
  useEffect(() => {
    try { localStorage.setItem("shemar_cart", JSON.stringify(cart)); } catch { /* The cart then lasts until the page is reloaded. */ }
  }, [cart]);
  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const setQuantity = (key, quantity) => setCart((current) => {
    const next = { ...current };
    if (quantity > 0) next[key] = Math.min(quantity, 20);
    else delete next[key];
    return next;
  });
  // Wishlist: ids of the pieces the customer saved, kept in this browser like the cart.
  const [wished, setWished] = useState(() => {
    try { const saved = JSON.parse(localStorage.getItem("shemar_wishlist") || "[]"); return Array.isArray(saved) ? saved.map(String) : []; } catch { return []; }
  });
  useEffect(() => {
    try { localStorage.setItem("shemar_wishlist", JSON.stringify(wished)); } catch { /* The wishlist then lasts until the page is reloaded. */ }
  }, [wished]);
  // The signed-in customer. The token is kept in this browser so they stay signed in.
  const [token, setToken] = useState(() => { try { return localStorage.getItem("shemar_customer_token") || ""; } catch { return ""; } });
  const [customer, setCustomer] = useState(null);
  const pushed = useRef(null);  // The wishlist last sent to the account, as text; null until the two are merged.
  const keepToken = (value) => {
    try { if (value) localStorage.setItem("shemar_customer_token", value); else localStorage.removeItem("shemar_customer_token"); } catch { /* Signed in until the page is reloaded. */ }
    setToken(value);
  };
  const account = {
    customer, token: customer ? token : "", setCustomer,
    signIn: (result) => { pushed.current = null; keepToken(result.token); setCustomer(result.customer); },
    // The wishlist is in the account, so it is cleared here for whoever uses this browser next.
    signOut: () => { pushed.current = null; keepToken(""); setCustomer(null); setWished([]); },
  };
  useEffect(() => {
    if (!token || customer) return;
    api.account(token).then(setCustomer).catch((error) => { if (error.status === 401) keepToken(""); });
  }, [token]);
  // On sign-in the pieces saved in this browser join the account's; after that every change is sent.
  useEffect(() => {
    if (!customer) return;
    const send = (list) => {
      const ids = list.map(Number).filter(Number.isInteger);
      pushed.current = JSON.stringify(ids);
      api.saveWishlist(token, ids).catch(() => { pushed.current = "retry"; });
    };
    if (pushed.current === null) {
      const merged = [...new Set([...customer.wishlist.map(String), ...wished])];
      setWished(merged);
      send(merged);
    } else if (pushed.current !== JSON.stringify(wished.map(Number).filter(Number.isInteger))) send(wished);
  }, [customer?.email, wished]);
  // Paystack sends the customer back to the site with ?reference=... in the address.
  const [paymentReference, setPaymentReference] = useState(
    () => new URLSearchParams(window.location.search).get("reference") || ""
  );
  const pageFromAddress = () => (
    window.location.hash === "#admin" ? "admin"
      : window.location.hash === "#checkout" ? "checkout"
        : window.location.hash === "#track" ? "track"
        : window.location.hash === "#wishlist" ? "wishlist"
        : window.location.hash === "#account" ? "account"
        : window.location.hash.startsWith("#product-") ? "product" : "store"
  );
  const productFromAddress = () => window.location.hash.replace("#product-", "");
  const [productId, setProductId] = useState(productFromAddress);
  const [chatOpen, setChatOpen] = useState(false);
  const [cartNotice, setCartNotice] = useState("");
  const [faqs, setFaqs] = useState(knowledgeBase);
  const [products, setProducts] = useState(() => seedProducts.map((product) => ({
    // Ratings come only from customer reviews, which the built-in catalogue does not have.
    ...product, price_kobo: Number(product.price.replace(/[^0-9]/g, "")) * 100, in_stock: true, rating: null, review_count: 0,
  })));
  // The site keeps working on its built-in FAQs and catalogue when the server cannot be reached.
  const loadFaqs = () => api.faqs().then((rows) => rows.length && setFaqs(rows)).catch(() => {});
  const loadProducts = () => api.products().then((rows) => rows.length && setProducts(rows.map((row) => ({
    ...row,
    price: formatNaira(row.price_kobo),
    image: productImages[row.image] || (/^(https:\/\/|\/)/.test(row.image || "") ? row.image : null),
    image_back: /^(https:\/\/|\/)/.test(row.image_back || "") ? row.image_back : null,
    sizes: row.sizes || [],
    stock: row.stock || {},
    gallery: (row.gallery || []).filter((src) => /^(https:\/\/|\/)/.test(src)),
    colors: row.colors || [],
    spin_images: (row.spin_images || []).filter((src) => /^(https:\/\/|\/)/.test(src)),
  })))).catch(() => {});
  // The shop's WhatsApp number, set in the console; "" hides the WhatsApp button.
  const [whatsapp, setWhatsapp] = useState("");
  useEffect(() => { loadFaqs(); loadProducts(); api.config().then((value) => setWhatsapp(value.whatsapp || "")).catch(() => {}); }, []);
  const [page, setPage] = useState(() => (paymentReference ? "checkout" : pageFromAddress()));
  useEffect(() => {
    const onHashChange = () => {
      // On the live shop the admin lives at the console address only.
      if (onLiveShop && window.location.hash === "#admin") { window.location.replace(CONSOLE_URL); return; }
      setPage(pageFromAddress()); setProductId(productFromAddress());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  useEffect(() => {
    // The target section only exists after the page switch renders, so scroll once it has.
    const target = page === "store" && window.location.hash ? document.querySelector(window.location.hash) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [page]);
  const addToCart = (product, quantity = 1, size = null, color = null) => {
    if (soldOut(product)) return;
    const key = cartKey(product.id, size, color);
    const left = stockLeft(product, size, color);
    const wanted = (cart[key] || 0) + quantity;
    setQuantity(key, left === null ? wanted : Math.min(wanted, left));
    const picked = optionsLabel(size, color);
    setCartNotice(left !== null && wanted > left
      ? `Only ${left} left — ${left === 1 ? "it is" : `all ${left} are`} in your cart`
      : `${product.name}${picked ? ` (${picked})` : ""} added to cart`);
    window.setTimeout(() => setCartNotice(""), 2200);
  };

  const wish = {
    has: (id) => wished.includes(String(id)),
    toggle: (product) => {
      const id = String(product.id);
      const saved = wished.includes(id);
      // From the latest list, so two quick presses both count.
      setWished((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]));
      setCartNotice(saved ? `${product.name} removed from your wishlist` : `${product.name} saved to your wishlist`);
      window.setTimeout(() => setCartNotice(""), 2200);
    },
  };
  // Only pieces still in the collection are counted.
  const wishCount = products.filter((product) => wish.has(product.id)).length;

  return (
    <AccountContext.Provider value={account}>
    <WishContext.Provider value={wish}>
    <div className="min-h-screen bg-black pb-[68px] text-white md:pb-0">
      <Header cartCount={cartCount} wishCount={wishCount} customer={customer} page={page} onTryChatbot={() => setChatOpen(true)} />
      {page === "admin" ? (
        <Admin onFaqsChanged={loadFaqs} onProductsChanged={loadProducts} />
      ) : page === "track" ? (
        <Track onTryChatbot={() => setChatOpen(true)} />
      ) : page === "account" ? (
        <Account onTryChatbot={() => setChatOpen(true)} />
      ) : page === "wishlist" ? (
        <Wishlist products={products} />
      ) : page === "checkout" ? (
        <Checkout products={products} cart={cart} setQuantity={setQuantity} clearCart={() => setCart({})}
          paymentReference={paymentReference}
          onPaymentChecked={() => {
            // Drop ?reference=... so a reload does not check the same payment again.
            window.history.replaceState(null, "", window.location.pathname + "#checkout");
            setPaymentReference("");
          }} />
      ) : (
        page === "product" ? (
          <ProductView products={products} productId={productId} onAddToCart={addToCart} onTryChatbot={() => setChatOpen(true)} onReviewed={loadProducts} whatsapp={whatsapp} />
        ) : (
          <Home products={products} onTryChatbot={() => setChatOpen(true)} />
        )
      )}

      <footer className="border-t border-[#EDC58B]/20 bg-black px-4 py-10 text-center text-sm text-neutral-500">
        <p>
          © 2026 Shemar Collections. All rights reserved.
        </p>
      </footer>

      {cartNotice && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed left-1/2 top-24 z-[60] -translate-x-1/2 rounded-2xl border border-[#EDC58B]/30 bg-[#111111] px-5 py-3 text-sm text-white shadow-2xl"
        >
          <span className="mr-2 text-[#EDC58B]">✓</span>{cartNotice}
        </motion.div>
      )}
      <ChatbotWidget open={chatOpen} setOpen={setChatOpen} faqs={faqs} products={products} />
      {page !== "admin" && !chatOpen && <TabBar cartCount={cartCount} wishCount={wishCount} customer={customer} page={page} onTryChatbot={() => setChatOpen(true)} />}
    </div>
    </WishContext.Provider>
    </AccountContext.Provider>
  );
}
