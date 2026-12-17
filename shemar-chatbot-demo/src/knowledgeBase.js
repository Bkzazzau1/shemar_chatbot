// Starting FAQ set. The server is seeded from this list, and the site falls back to it when the API cannot be reached.
export const knowledgeBase = [
  {
    intent: "greeting",
    keywords: ["hello", "hi", "hey", "good morning", "good afternoon"],
    answer:
      "Hello! Welcome to Shemar Collections. I can help you with products, delivery, payment, returns, order tracking and customer support.",
  },
  {
    intent: "delivery_fee",
    keywords: ["delivery fee", "delivery fees", "delivery cost", "delivery charge", "shipping fee", "shipping cost", "how much is delivery", "how much", "fee"],
    answer:
      "Delivery fees depend on your location and package size. Deliveries within Kaduna cost less than interstate deliveries, and the exact fee is confirmed before you make payment.",
  },
  {
    intent: "delivery_time",
    keywords: ["how long", "how many days", "when will", "delivery time", "arrive", "fast delivery", "express"],
    answer:
      "Orders within Kaduna are usually delivered in 1 to 2 working days. Other states in Nigeria usually take 2 to 5 working days after payment is confirmed.",
  },
  {
    intent: "international_shipping",
    keywords: ["international", "outside nigeria", "abroad", "overseas", "uk", "usa", "ghana"],
    answer:
      "Shemar Collections currently delivers within Nigeria. For delivery outside Nigeria, please contact customer support so we can confirm options and costs for your country.",
  },
  {
    intent: "delivery",
    keywords: [
      "delivery",
      "deliver",
      "location",
      "kaduna",
      "abuja",
      "lagos",
      "shipping",
      "nationwide",
      "send",
      "waybill",
    ],
    answer:
      "Shemar Collections offers delivery to major locations in Nigeria including Kaduna, Abuja, Lagos, Kano and other cities. Delivery time depends on the customer’s location and selected delivery option.",
  },
  {
    intent: "payment",
    keywords: ["payment", "pay", "card", "transfer", "bank", "cash", "pos", "pay on delivery", "payment on delivery"],
    answer:
      "When online payment is available, you pay securely at checkout after placing your order. Otherwise the Shemar team contacts you after you order to arrange payment. Never share card details, PINs or passwords in this chat.",
  },
  {
    intent: "return_policy",
    keywords: ["return", "refund", "exchange", "wrong", "damaged", "replace"],
    answer:
      "The example return policy says to contact the shop promptly, ideally within 24 hours, if an item is damaged or incorrect. A real exchange or refund depends on the shop's current terms; this demonstration does not process returns.",
  },
  {
    intent: "cancel_order",
    keywords: ["cancel", "cancellation", "cancel my order"],
    answer:
      "You can cancel an order before it is dispatched. Please contact customer support with your order number as soon as possible. Orders that have already been dispatched follow the return policy.",
  },
  {
    intent: "change_order",
    keywords: ["change", "change my order", "modify", "edit my order", "change address", "change size"],
    answer:
      "You can change the size, colour or delivery address of an order before it is dispatched. Send your order number and the change you need to customer support.",
  },
  {
    intent: "order",
    keywords: ["order", "buy", "place", "purchase", "cart", "checkout"],
    answer:
      "Browse the collection, click Add to cart, then open your cart and choose Checkout. Enter your name, phone number, email and delivery address to place the order. You will get an order reference to quote if you contact us.",
  },
  {
    intent: "tracking",
    keywords: ["track", "tracking", "where", "status", "my order", "dispatch"],
    answer:
      "Open Track order in the menu at the top of the site, then enter your order reference (it starts with SHM-) and the email you used at checkout to see your order's status. If you cannot find your reference, use Request human support here and leave your phone number.",
  },
  {
    intent: "size_guide",
    keywords: ["size", "sizes", "measurement", "measurements", "fit"],
    answer:
      "Our women’s clothing is available in different sizes. Please check the size guide for each item or send your bust, waist and hip measurements to customer support for assistance.",
  },
  {
    intent: "stock_availability",
    keywords: ["stock", "in stock", "out of stock", "still available"],
    answer:
      "Product availability is updated regularly. Please tell me the name of the item you want, and customer support can confirm its current colour and size availability.",
  },
  {
    intent: "discount",
    keywords: ["discount", "discounts", "sale", "promo", "promotion", "coupon", "cheaper"],
    answer:
      "Shemar Collections offers discounts during selected promotions and seasonal sales. Follow our updates or contact customer support to learn about current offers.",
  },
  {
    intent: "store_location",
    keywords: ["shop location", "store location", "address", "visit", "physical shop", "physical"],
    answer:
      "You can contact Shemar Collections customer support for our current store address and directions before visiting the physical shop.",
  },
  {
    intent: "business_hours",
    keywords: ["opening", "closing", "business hours", "working hours", "open today", "what time"],
    answer:
      "The sample support hours shown here are Monday to Saturday, 9:00 AM to 6:00 PM. These are demonstration details; verify the shop's current hours before visiting or contacting it.",
  },
  {
    intent: "price",
    keywords: ["price", "prices", "cost", "how much does", "expensive", "affordable", "budget"],
    answer:
      "Prices are shown on each product card. For example, scarves start from ₦18,500, handbags from ₦45,000 and evening dresses from ₦58,000.",
  },
  {
    intent: "colours",
    keywords: ["colour", "colours", "color", "colors", "other colour", "other colours"],
    answer:
      "Many of our items come in more than one colour. Tell customer support the product name and they will confirm which colours are currently available.",
  },
  {
    intent: "quality",
    keywords: ["original", "quality", "fabric", "material", "authentic", "genuine"],
    answer:
      "Material, fabric and care details can vary between garments. This demonstration does not verify product composition, so ask the shop for the exact fabric, close-up photographs and care label before ordering.",
  },
  {
    intent: "care_instructions",
    keywords: ["wash", "washing", "iron", "dry clean", "care for", "care instructions", "fade"],
    answer:
      "Hand-wash delicate items in cold water, or dry-clean silk, embellished gowns and abayas. Iron on low heat on the reverse side and dry away from direct sunlight to protect the colour.",
  },
  {
    intent: "custom_tailoring",
    keywords: ["custom", "tailor", "tailoring", "sew", "made to measure", "customise", "customize", "bespoke"],
    answer:
      "Custom or made-to-measure requests can be discussed with customer support. Please share your measurements, the style you want and your deadline.",
  },
  {
    intent: "occasion_wear",
    keywords: ["wedding", "weddings", "bridal", "party", "parties", "occasion", "owambe", "event", "dinner"],
    answer:
      "For weddings, parties and special events, we recommend our luxury evening dresses, Ankara gowns, kaftans and gold jewelry sets. Customer support can help you style a complete look.",
  },
  {
    intent: "new_arrivals",
    keywords: ["new arrivals", "new arrival", "new collection", "latest", "restock", "new items", "whats new", "what is new"],
    answer:
      "New arrivals are added regularly. Check the Products section for the latest items, or ask customer support about restocks of a particular item.",
  },
  {
    intent: "wholesale",
    keywords: ["wholesale", "bulk", "reseller", "resell", "large order"],
    answer:
      "For a bulk order, tell the shop which items and quantities you need and request a quotation. Wholesale availability and pricing are not confirmed by this demonstration.",
  },
  {
    intent: "gift",
    keywords: ["gift", "gifts", "gift wrap", "gift wrapping", "wrapping", "present", "voucher"],
    answer:
      "Gift wrapping and a personal message can be requested from the shop, subject to confirmation. This demonstration has no live gift-order checkout.",
  },
  {
    intent: "products",
    keywords: [
      "product",
      "sell",
      "scarf",
      "bag",
      "bags",
      "dress",
      "gown",
      "abaya",
      "kaftan",
      "heels",
      "shoe",
      "jewelry",
      "accessories",
      "women",
      "ladies",
      "fashion",
      "clothes",
      "available",
    ],
    answer:
      "Shemar Collections specializes in women’s fashion items such as luxury dresses, gowns, scarves, handbags, abayas, kaftans, corporate wear, heels and fashion accessories.",
  },
  {
    intent: "support",
    keywords: [
      "support",
      "contact",
      "help",
      "agent",
      "customer care",
      "phone",
      "whatsapp",
    ],
    answer:
      "You can contact Shemar Collections support through WhatsApp, phone call, or the customer support form on the website. A human support officer can assist when the chatbot cannot resolve the issue.",
  },
  { intent: "account_access", keywords: ["log in", "login", "password", "sign in", "my account"], answer: "Please contact customer support for assistance with your account or password." },
  { intent: "complaint", keywords: ["complaint", "not been attended", "not resolved", "dissatisfied"], answer: "We are sorry your concern remains unresolved. Please request human support for follow-up." },
  { intent: "thanks", keywords: ["thank", "thanks", "thank you", "bye", "goodbye"], answer: "You are welcome! Thank you for shopping with Shemar Collections. Ask me anything else at any time." },
  { intent: "service_information", keywords: ["what services", "services do you offer", "what can you help with", "how does it work"], answer: "I can help explain the sample collection, prices, sizing, delivery, payment options, returns and order questions. This is a demonstration, so real orders and payments are not connected." },
  { intent: "payment_confirmation", keywords: ["payment confirmation", "i have paid", "i paid", "transfer receipt", "payment pending", "payment successful", "payment not reflecting"], answer: "Once a real payment has been made, the shop must confirm it through its verified payment channel. This demo cannot check transactions." },
  { intent: "pay_on_delivery", keywords: ["pay on delivery", "cash on delivery", "payment on delivery", "pay when it arrives"], answer: "Payment on delivery depends on the merchant and destination. It is mentioned in this demo's sample policies, but confirm whether it is offered for a real order before relying on it." },
  { intent: "wrong_item", keywords: ["wrong item", "incorrect item", "wrong colour sent", "wrong size sent", "sent the wrong item"], answer: "Sorry if an order arrives different from what you selected. Keep the packaging and order details, take a clear photo and contact the shop through its verified support channel for an exchange review." },
  { intent: "damaged_item", keywords: ["arrived damaged", "damaged package", "item is damaged", "defective product", "torn dress"], answer: "If an item arrives damaged, keep the packaging, take photos of the problem and contact the seller promptly with the order reference. This demo cannot create a real return ticket." },
  { intent: "checkout_support", keywords: ["checkout not working", "cannot checkout", "can't checkout", "cart error", "checkout error"], answer: "Sorry you are having trouble at checkout. Please check that your name, phone number, email and delivery address are filled in, then try again. If it still fails, use Request human support here and leave your phone number so the Shemar team can help." },
  { intent: "gift_delivery", keywords: ["send as a gift", "send to someone", "gift for someone", "deliver a gift"], answer: "A gift order would need the recipient's delivery arrangements confirmed by the shop. Gift wrapping is shown as a sample service, not a confirmed live order option." },
  { intent: "returns_eligibility", keywords: ["return after", "refund timeline", "return window", "how many days to return"], answer: "The demonstration FAQ refers to contacting support within 24 hours of delivery for an issue. Actual return eligibility and refund timing must be confirmed against the shop's current policies." },
  { intent: "store_pickup", keywords: ["can i collect", "pick up", "pickup", "collect in person", "self collection"], answer: "Collection arrangements depend on whether the shop has an active pickup location. This demo has no verified collection address, so confirm arrangements directly before travelling." },
  { intent: "delivery_address", keywords: ["change delivery address", "change my delivery address", "wrong address", "update my address", "delivery address change"], answer: "If you need to change an address, contact the shop with your order reference before dispatch. This demo does not update real orders or addresses." },
  { intent: "privacy", keywords: ["is this secure", "is my information safe", "privacy", "personal information", "card details", "is my data saved", "what do you store", "what data do you store", "demo store", "information does this demo store"], answer: "This chat is a browser-only demonstration. Conversation records are saved locally in this browser for the demo administrator view. Do not enter private account details, payment information or passwords." },
  { intent: "preorder", keywords: ["preorder", "pre order", "reserve an item", "out of stock"], answer: "This sample catalogue is not linked to stock or reservations. A real preorder can only be confirmed by the shop through its official contact channel." },
  { intent: "size_exchange", keywords: ["exchange my size", "exchange for another size", "swap for another size", "different size", "wrong size"], answer: "If a size does not fit, ask the shop about exchanging it before returning the garment. Keep the item in suitable condition and check the return requirements. This demo cannot open a real exchange request." },
  { intent: "order_number", keywords: ["where do i find my order number", "lost my order number", "order reference", "order id"], answer: "A real order reference is usually in an order confirmation message or receipt. This demo does not generate order numbers or retrieve purchases. Please ask the shop if you cannot find yours." },
  { intent: "late_delivery", keywords: ["order is late", "delivery is late", "delivery is delayed", "order is delayed", "delayed", "delay", "not delivered", "hasnt arrived", "has not arrived", "still waiting", "havent received my order"], answer: "Sorry your order is taking longer than expected. Courier delays can happen, especially for interstate deliveries. Contact the shop with your order reference so they can check with the courier. This demo cannot see real deliveries." },
  { intent: "missing_item", keywords: ["missing item", "item missing", "is missing", "missing from my order", "incomplete order", "not everything arrived", "part of my order"], answer: "If part of your order is missing, check whether it was sent in separate packages, then contact the shop with your order reference and a photo of what you received. The shop can confirm and send the missing item." },
  { intent: "order_confirmation", keywords: ["did my order go through", "order confirmation", "confirm my order", "is my order confirmed", "confirmation email", "confirmation message", "didnt get a confirmation"], answer: "A real order is confirmed by the shop after payment, usually by message or email. This demo does not create real orders, so no confirmation will be sent." },
  { intent: "refund_status", keywords: ["my refund", "where is my refund", "refund status", "when will i get my refund", "refund not received", "how long does a refund take"], answer: "Once a return is approved, refunds are usually sent back through the original payment method. Bank transfers can take a few working days to reflect. The shop must confirm the status of a real refund." },
  { intent: "installment", keywords: ["installment", "installments", "instalment", "instalments", "pay in parts", "part payment", "pay in instalments", "pay in installments", "pay small small", "layaway"], answer: "Part payment or instalments would need to be agreed with the shop before ordering. This demo does not process payments, so please ask customer support whether it is available for the item you want." },
  { intent: "price_negotiation", keywords: ["last price", "final price", "price negotiable", "is the price negotiable", "reduce the price", "negotiate", "negotiable", "best price", "can you reduce"], answer: "Prices in the catalogue are fixed sample prices. For bulk orders or during promotions the shop may offer a better price, so ask customer support about current offers." },
  { intent: "plus_size", keywords: ["plus size", "plus sizes", "big size", "bigger size", "curvy", "petite", "xl", "xxl", "3xl", "small size"], answer: "Shemar Collections aims to offer styles for a range of body types. Send your bust, waist and hip measurements to customer support and they can confirm which sizes or alterations are available." },
  { intent: "modest_wear", keywords: ["modest", "modest wear", "modest dresses", "sell hijab", "sell hijabs", "hijab", "long sleeve", "long sleeves", "covered", "islamic wear", "jilbab"], answer: "For modest styles, see our abaya sets, kaftans and Ankara gowns, which come in longer lengths with fuller coverage. Customer support can suggest matching scarves." },
  { intent: "styling_advice", keywords: ["what goes with", "match with", "matches with", "styling", "style me", "outfit idea", "outfit ideas", "what should i wear", "recommend", "suggest"], answer: "A simple luxury look pairs the black evening dress with the gold jewelry set and luxury heels. For a modest look, try an abaya set with the gold silk scarf and the elegant handbag." },
  { intent: "jewelry", keywords: ["jewelry", "jewellery", "sell jewelry", "sell jewellery", "sell earrings", "sell necklaces", "necklace", "earrings", "bracelet", "gold set"], answer: "Our gold fashion jewelry set includes pieces that pair well with evening dresses and gowns. It is fashion jewelry, not solid gold. Ask customer support for exact pieces and finish." },
  { intent: "holiday_hours", keywords: ["sunday", "sundays", "public holiday", "holiday", "holidays", "weekend", "christmas", "sallah", "eid"], answer: "Customer support is usually closed on Sundays and some public holidays. Messages received then are answered on the next working day, and deliveries may take longer around festive periods." },
  { intent: "loyalty", keywords: ["loyalty", "reward", "rewards", "points", "vip", "membership", "returning customer"], answer: "This demo has no loyalty or rewards programme. A real shop may offer special deals to returning customers, so ask customer support about current offers." },
  { intent: "social_media", keywords: ["instagram", "facebook", "tiktok", "twitter", "social media", "follow you", "newsletter"], answer: "Shemar Collections shares new arrivals and promotions on social media. Use only the shop's verified pages, and never send payment to an account you cannot verify." },
  { intent: "leave_review", keywords: ["leave a review", "write a review", "give feedback", "reviews", "testimonial"], answer: "Thank you for wanting to share your experience! Use the rating buttons under my answers, or contact customer support to leave a review of your order." },
];
