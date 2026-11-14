const crypto = require("crypto");

// Razorpay — server-side calls only, mirroring lib/cashfree.js so the two can
// be swapped behind lib/paymentGateway.js. Keys never leave the server; the
// browser only gets the public key id and the Razorpay order id.
//
//   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET — from the Razorpay dashboard
//   RAZORPAY_WEBHOOK_SECRET              — the webhook's signing secret
//   RAZORPAY_API_BASE                    — local testing only: a stand-in
//                                          for Razorpay's API (never set live)
//
// The mode (test/live) is read from the key id itself — "rzp_live_…" is live,
// anything else (e.g. "rzp_test_…") is test — so there's no separate env flag.
const BASE = "https://api.razorpay.com/v1";

function isConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function mode() {
  return String(process.env.RAZORPAY_KEY_ID || "").startsWith("rzp_live_") ? "production" : "sandbox";
}

// What the browser may know: whether to offer online payment, the mode, and
// the public key id Razorpay Checkout needs (the secret is never sent).
function publicConfig() {
  return { enabled: isConfigured(), provider: "razorpay", mode: mode(), keyId: process.env.RAZORPAY_KEY_ID || null };
}

function authHeader() {
  const token = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  return `Basic ${token}`;
}

async function call(method, path, body) {
  const res = await fetch((process.env.RAZORPAY_API_BASE || BASE) + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: authHeader() },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error?.description || data.error?.reason || data.message || "unknown error";
    const err = new Error(`Razorpay ${method} ${path} failed (${res.status}): ${msg}`);
    err.status = res.status;
    err.razorpay = data;
    throw err;
  }
  return data;
}

const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const toRupees = (paise) => Math.round(Number(paise)) / 100;

// Razorpay generates its own order id (order_…); `aewaOrderId` is carried in
// receipt + notes so a webhook or status check can map it back to our order.
async function createOrder({ orderId, amount, customer, note }) {
  const order = await call("POST", "/orders", {
    amount: toPaise(amount),
    currency: "INR",
    receipt: orderId,
    notes: { aewaOrderId: orderId, ...(customer?.id ? { customerId: String(customer.id) } : {}), ...(note ? { note } : {}) }
  });
  return order; // { id, amount, amount_paid, status, ... }
}

function getOrder(rzpOrderId) {
  return call("GET", `/orders/${encodeURIComponent(rzpOrderId)}`);
}

// Every payment attempt on the order (failed ones included).
async function getPayments(rzpOrderId) {
  const data = await call("GET", `/orders/${encodeURIComponent(rzpOrderId)}/payments`);
  return Array.isArray(data?.items) ? data.items : [];
}

// A captured payment is money actually taken (authorized-but-not-captured
// isn't settled); null if there is none.
async function getSuccessfulPayment(rzpOrderId) {
  return (await getPayments(rzpOrderId)).find((p) => p.status === "captured") || null;
}

// Razorpay webhook signature: hex HMAC-SHA256(rawBody, webhook secret),
// compared to the x-razorpay-signature header over the exact bytes sent.
// Returns { ok } / { ok:false, reason } like cashfree.checkWebhookSignature.
function checkWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return { ok: false, reason: "no_secret" };
  if (!rawBody || !rawBody.length || !signature) return { ok: false, reason: "missing_headers" };
  const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), "utf8");
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(body).digest("hex"));
  const given = Buffer.from(String(signature));
  const ok = expected.length === given.length && crypto.timingSafeEqual(expected, given);
  return ok ? { ok: true } : { ok: false, reason: "mismatch" };
}

module.exports = {
  provider: "razorpay",
  isConfigured, publicConfig, mode, createOrder, getOrder, getPayments, getSuccessfulPayment,
  checkWebhookSignature, toRupees
};
