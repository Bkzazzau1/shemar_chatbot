// Client for the Shemar API (backend/ in this repository, served at api.shemar.store).
// For local work, put VITE_SHEMAR_API_URL=http://localhost:8040 in .env.local.
const API = (import.meta.env.VITE_SHEMAR_API_URL || "https://api.shemar.store").replace(/\/$/, "");

async function request(path, { method = "GET", body, token } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(API + path, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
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

export const api = {
  faqs: () => request("/faqs"),
  products: () => request("/products"),
  chat: (body) => request("/chat", { method: "POST", body }),
  feedback: (body) => request("/feedback", { method: "POST", body }),
  escalate: (body) => request("/escalations", { method: "POST", body }),

  config: () => request("/config"),
  createOrder: (body) => request("/orders", { method: "POST", body }),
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
  saveProduct: (token, id, body) =>
    request(id ? `/admin/products/${id}` : "/admin/products", { method: id ? "PUT" : "POST", token, body }),
  setOrderStatus: (token, id, status) =>
    request(`/admin/orders/${id}`, { method: "PATCH", token, body: { status } }),
};
