// Client for the Shemar API (backend/ in this repository, served at api.shemar.store).
// For local work, put VITE_SHEMAR_API_URL=http://localhost:8040 in .env.local.
const API = (import.meta.env.VITE_SHEMAR_API_URL || "https://api.shemar.store").replace(/\/$/, "");

async function request(path, { method = "GET", body, token, file } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(API + path, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(file ? { "Content-Type": file.type || "application/octet-stream" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: file || (body ? JSON.stringify(body) : undefined),
      signal: controller.signal,
    });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(
        typeof data?.detail === "string" ? data.detail : "Please check the details and try again."
      );
      error.status = response.status;
      throw error;
    }
    return data;
  } finally {
    clearTimeout(timeoutId);
  }
}

// One id per browser tab ties a customer's feedback and support requests to their own chat.
export function chatSessionId() {
  try {
    let id = sessionStorage.getItem("shemar_chat_session");
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem("shemar_chat_session", id);
    }
    return id;
  } catch {
    return "tab-" + Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  }
}

export const formatNaira = (kobo) => "₦" + Math.round(kobo / 100).toLocaleString("en-NG");

// A cart line is one product in one size and colour. Its key is "id", or "id|size|colour"
// when the customer picked any; size and colour names never contain a bar.
export const cartKey = (id, size, color) => (size || color ? `${id}|${size || ""}|${color || ""}` : String(id));
export const cartLine = (key) => {
  const [id, size = "", color = ""] = String(key).split("|");
  return { id, size: size || null, color: color || null };
};
// How many are left of a piece in this size and colour, or null when the shop does not count it.
export const stockLeft = (product, size, color) => {
  const left = product.stock?.[`${size || ""}|${color || ""}`];
  return Number.isInteger(left) ? left : null;
};
// Nothing of the piece can be bought: it is switched off, or every size and colour is at zero.
export const soldOut = (product) => {
  if (product.in_stock === false) return true;
  const sizes = product.sizes?.length ? product.sizes : [null];
  const colors = product.colors?.length ? product.colors : [null];
  return sizes.every((size) => colors.every((color) => stockLeft(product, size, color) === 0));
};
// "Size M · Black", or "" when nothing was picked.
export const optionsLabel = (size, color) => [size && `Size ${size}`, color].filter(Boolean).join(" · ");

export const api = {
  faqs: () => request("/faqs"),
  products: () => request("/products"),
  chat: (body) => request("/chat", { method: "POST", body }),
  feedback: (body) => request("/feedback", { method: "POST", body }),
  escalate: (body) => request("/escalations", { method: "POST", body }),

  productReviews: (id) => request(`/products/${id}/reviews`),
  addReview: (id, body) => request(`/products/${id}/reviews`, { method: "POST", body }),

  config: () => request("/config"),
  deliveryZones: () => request("/delivery-zones"),
  // token: the signed-in customer's, so the order shows in their account. Optional.
  checkDiscount: (code, subtotal_kobo) => request("/discounts/check", { method: "POST", body: { code, subtotal_kobo } }),
  createOrder: (body, token) => request("/orders", { method: "POST", body, token }),

  register: (body) => request("/account/register", { method: "POST", body }),
  customerLogin: (email, password) => request("/account/login", { method: "POST", body: { email, password } }),
  account: (token) => request("/account", { token }),
  saveProfile: (token, body) => request("/account", { method: "PUT", token, body }),
  customerPassword: (token, current_password, new_password) =>
    request("/account/password", { method: "POST", token, body: { current_password, new_password } }),
  saveWishlist: (token, product_ids) => request("/account/wishlist", { method: "PUT", token, body: { product_ids } }),
  myOrders: (token) => request("/account/orders", { token }),
  forgotPassword: (email) => request("/account/forgot", { method: "POST", body: { email } }),
  resetPassword: (body) => request("/account/reset", { method: "POST", body }),
  getOrder: (reference, email) =>
    request(`/orders/${encodeURIComponent(reference)}?email=${encodeURIComponent(email)}`),
  payOrder: (reference, email) =>
    request(`/orders/${encodeURIComponent(reference)}/pay`, { method: "POST", body: { email } }),
  verifyPayment: (paymentReference) => request(`/payments/verify/${encodeURIComponent(paymentReference)}`),

  login: (username, password) => request("/admin/login", { method: "POST", body: { username, password } }),
  changePassword: (token, current_password, new_password) =>
    request("/admin/password", { method: "POST", token, body: { current_password, new_password } }),
  adminGet: (token, name) => request(`/admin/${name}`, { token }),
  saveFaq: (token, id, body) =>
    request(id ? `/admin/faqs/${id}` : "/admin/faqs", { method: id ? "PUT" : "POST", token, body }),
  deleteFaq: (token, id) => request(`/admin/faqs/${id}`, { method: "DELETE", token }),
  setEscalationStatus: (token, id, status) =>
    request(`/admin/escalations/${id}`, { method: "PATCH", token, body: { status } }),
  setReviewHidden: (token, id, hidden) => request(`/admin/reviews/${id}`, { method: "PATCH", token, body: { hidden } }),
  deleteReview: (token, id) => request(`/admin/reviews/${id}`, { method: "DELETE", token }),
  saveProduct: (token, id, body) =>
    request(id ? `/admin/products/${id}` : "/admin/products", { method: id ? "PUT" : "POST", token, body }),
  deleteProduct: (token, id) => request(`/admin/products/${id}`, { method: "DELETE", token }),
  saveCategory: (token, id, name) =>
    request(id ? `/admin/categories/${id}` : "/admin/categories", { method: id ? "PUT" : "POST", token, body: { name } }),
  deleteCategory: (token, id) => request(`/admin/categories/${id}`, { method: "DELETE", token }),
  saveDeliveryZone: (token, id, body) =>
    request(id ? `/admin/delivery-zones/${id}` : "/admin/delivery-zones", { method: id ? "PUT" : "POST", token, body }),
  deleteDeliveryZone: (token, id) => request(`/admin/delivery-zones/${id}`, { method: "DELETE", token }),
  saveDiscount: (token, id, body) =>
    request(id ? `/admin/discounts/${id}` : "/admin/discounts", { method: id ? "PUT" : "POST", token, body }),
  deleteDiscount: (token, id) => request(`/admin/discounts/${id}`, { method: "DELETE", token }),
  setWhatsApp: (token, number) => request("/admin/whatsapp", { method: "PUT", token, body: { number } }),
  uploadPhoto: (token, file) => request("/admin/uploads", { method: "POST", token, file }),
  setOrderStatus: (token, id, status) =>
    request(`/admin/orders/${id}`, { method: "PATCH", token, body: { status } }),
};

// Shrinks a chosen photo to at most 1400 px and saves it as WebP (PNG where the browser cannot),
// so uploads stay small. Also reports whether the photo has a transparent background.
export async function preparePhoto(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const corners = [[0, 0], [canvas.width - 1, 0], [0, canvas.height - 1], [canvas.width - 1, canvas.height - 1]];
  const cutout = corners.every(([x, y]) => context.getImageData(x, y, 1, 1).data[3] < 16);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.9))
    || await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  return { blob, cutout };
}

// A link that opens a WhatsApp chat with the shop, with the message already typed.
export const whatsappLink = (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
