const crypto = require("crypto");

// Cashfree Payment Gateway (PG) — server-side calls only. The App ID and
// Secret Key never leave the server; the browser only ever sees an order's
// payment_session_id.
//
//   CASHFREE_APP_ID, CASHFREE_SECRET_KEY — from the Cashfree dashboard
//   CASHFREE_ENV                         — "production" or "sandbox" (default)
//   CASHFREE_API_BASE                    — local testing only: a stand-in
//                                          for Cashfree's API (never set live)
//
// Without both keys the gateway is off and the site keeps using the old
// QR + screenshot flow.
const API_VERSION = "2025-01-01";
const BASE = {
  sandbox: "https://sandbox.cashfree.com/pg",
  production: "https://api.cashfree.com/pg"
};

function mode() {
  return process.env.CASHFREE_ENV === "production" ? "production" : "sandbox";
}

function isConfigured() {
  return Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);
}

// What the frontend needs to know: whether to show "Pay online" at all, and
// which mode to start Cashfree's checkout script in.
function publicConfig() {
  return { enabled: isConfigured(), mode: mode() };
}

async function call(method, path, body) {
  const res = await fetch((process.env.CASHFREE_API_BASE || BASE[mode()]) + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-api-version": API_VERSION,
      "x-client-id": process.env.CASHFREE_APP_ID,
      "x-client-secret": process.env.CASHFREE_SECRET_KEY
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Cashfree ${method} ${path} failed (${res.status}): ${data.message || data.code || "unknown error"}`);
    err.status = res.status;
    err.cashfree = data;
    throw err;
  }
  return data;
}

function createOrder({ orderId, amount, customer, returnUrl, notifyUrl, note }) {
  return call("POST", "/orders", {
    order_id: orderId,
    order_amount: Number(Number(amount).toFixed(2)),
    order_currency: "INR",
    customer_details: {
      customer_id: customer.id,
      customer_name: customer.name || undefined,
      customer_email: customer.email || undefined,
      customer_phone: customer.phone
    },
    order_meta: {
      return_url: returnUrl,
      ...(notifyUrl ? { notify_url: notifyUrl } : {})
    },
    ...(note ? { order_note: note } : {})
  });
}

function getOrder(orderId) {
  return call("GET", `/orders/${encodeURIComponent(orderId)}`);
}

// Every payment attempt on the order (failed ones included).
async function getPayments(orderId) {
  const list = await call("GET", `/orders/${encodeURIComponent(orderId)}/payments`);
  return Array.isArray(list) ? list : [];
}

// The order's successful payment, or null.
async function getSuccessfulPayment(orderId) {
  return (await getPayments(orderId)).find((p) => p.payment_status === "SUCCESS") || null;
}

// Webhook signature: base64(HMAC-SHA256(timestamp + rawBody, secret key)).
// Cashfree's pseudocode puts a "." between the two while every code sample
// joins them directly, so both are accepted. A webhook only ever prompts a
// re-check against Cashfree's API (see gateway.routes.js), so it can't mark
// anything paid by itself either way.
function verifyWebhookSignature(rawBody, timestamp, signature) {
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!secret || !rawBody || !timestamp || !signature) return false;
  const given = Buffer.from(String(signature));
  return [`${timestamp}${rawBody}`, `${timestamp}.${rawBody}`].some((signed) => {
    const expected = Buffer.from(crypto.createHmac("sha256", secret).update(signed).digest("base64"));
    return expected.length === given.length && crypto.timingSafeEqual(expected, given);
  });
}

module.exports = { isConfigured, publicConfig, mode, createOrder, getOrder, getPayments, getSuccessfulPayment, verifyWebhookSignature };
