const cashfree = require("./cashfree");
const razorpay = require("./razorpay");

// One switchable payment gateway. PAYMENT_GATEWAY picks which one the site
// runs on ("cashfree" by default, or "razorpay"); each provider lives in its
// own lib (cashfree.js / razorpay.js) and this file normalises them to one
// interface so the routes don't care which is active.
//
//   PAYMENT_GATEWAY=cashfree | razorpay    — the switch (default: cashfree)
//
// An order remembers the provider that opened it (in its payload, so no DB
// column is needed), so switching the env flag never breaks orders already in
// flight, and old Cashfree orders (with no provider recorded) keep working.

function providerName() {
  return process.env.PAYMENT_GATEWAY === "razorpay" ? "razorpay" : "cashfree";
}

function mod(name) {
  return (name || providerName()) === "razorpay" ? razorpay : cashfree;
}

// The active provider's config for the browser: { enabled, provider, mode, keyId? }.
function publicConfig() {
  return mod().publicConfig();
}

function isConfigured() {
  return mod().isConfigured();
}

function activeProvider() {
  return providerName();
}

// Which provider opened this order, and its id at that provider. Old orders
// have no record → Cashfree, whose provider order id is our own order id.
function orderProvider(order) {
  return order?.payload?._gw?.provider || "cashfree";
}
function providerOrderIdOf(order) {
  return order?.payload?._gw?.providerOrderId || order.id;
}
function orderMode(order) {
  return mod(orderProvider(order)).mode();
}

// Opens an order at the active provider. Returns { provider, mode,
// providerOrderId, checkout } where `checkout` is exactly what the browser
// needs to start that provider's checkout.
async function createOrder({ orderId, amount, customer, returnUrl, notifyUrl, note }) {
  const provider = providerName();
  if (provider === "razorpay") {
    const order = await razorpay.createOrder({ orderId, amount, customer, note });
    return {
      provider,
      mode: razorpay.mode(),
      providerOrderId: order.id,
      checkout: {
        provider,
        mode: razorpay.mode(),
        keyId: process.env.RAZORPAY_KEY_ID,
        razorpayOrderId: order.id,
        amount: Number(amount),
        note: note || "",
        prefill: { name: customer?.name || "", email: customer?.email || "", contact: customer?.phone || "" }
      }
    };
  }
  const order = await cashfree.createOrder({ orderId, amount, customer, returnUrl, notifyUrl, note });
  return {
    provider,
    mode: cashfree.mode(),
    providerOrderId: orderId, // Cashfree uses our own order id
    checkout: { provider, mode: cashfree.mode(), paymentSessionId: order.payment_session_id }
  };
}

// Normalised view of an order's state at its provider, for fulfillOrder():
//   { state: "EXPIRED" }
//   { state: "OPEN", attempt: "pending" | "failed" | "none" }
//   { state: "PAID", orderAmount, payment: { id, transactionId, amount } | null }
async function fetchOrderState(order) {
  const provider = orderProvider(order);
  const providerOrderId = providerOrderIdOf(order);

  if (provider === "razorpay") {
    const rzp = await razorpay.getOrder(providerOrderId);
    if (rzp.status !== "paid") return { state: "OPEN", attempt: await razorpayAttempt(providerOrderId) };
    const paid = await razorpay.getSuccessfulPayment(providerOrderId);
    const acq = paid?.acquirer_data || {};
    const ref = acq.rrn || acq.upi_transaction_id || acq.bank_transaction_id || null;
    return {
      state: "PAID",
      orderAmount: razorpay.toRupees(rzp.amount),
      payment: paid
        ? { id: String(paid.id), transactionId: ref ? String(ref) : String(paid.id), amount: razorpay.toRupees(paid.amount) }
        : null
    };
  }

  const cf = await cashfree.getOrder(providerOrderId);
  if (cf.order_status === "EXPIRED" || cf.order_status === "TERMINATED") return { state: "EXPIRED" };
  if (cf.order_status !== "PAID") return { state: "OPEN", attempt: await cashfreeAttempt(providerOrderId) };
  const paid = await cashfree.getSuccessfulPayment(providerOrderId);
  const bankRef = paid?.bank_reference && paid.bank_reference !== "NA" ? String(paid.bank_reference) : null;
  return {
    state: "PAID",
    orderAmount: Number(cf.order_amount),
    payment: paid
      ? {
          id: String(paid.cf_payment_id),
          transactionId: bankRef || String(paid.cf_payment_id),
          amount: Number(paid.payment_amount ?? cf.order_amount)
        }
      : null
  };
}

async function cashfreeAttempt(providerOrderId) {
  try {
    const list = await cashfree.getPayments(providerOrderId);
    if (!list.length) return "none";
    return list.some((p) => p.payment_status === "PENDING" || p.payment_status === "NOT_ATTEMPTED") ? "pending" : "failed";
  } catch {
    return "pending";
  }
}

async function razorpayAttempt(providerOrderId) {
  try {
    const list = await razorpay.getPayments(providerOrderId);
    if (!list.length) return "none";
    return list.some((p) => ["created", "authorized"].includes(p.status)) ? "pending" : "failed";
  } catch {
    return "pending";
  }
}

// Verifies a webhook from either provider (detected by its signature header)
// and says which order it is about. Returns:
//   { ok:false, reason }                                        — rejected
//   { ok:true, provider, eventType, ourOrderId?, providerOrderId?, aewaOrderId? }
// The caller resolves our GatewayOrder from ourOrderId / aewaOrderId (both our
// own id) or, failing that, by providerOrderId.
function verifyWebhook(headers, rawBody) {
  const raw = Buffer.isBuffer(rawBody) ? rawBody : Buffer.alloc(0);
  const rzpSig = headers["x-razorpay-signature"];
  if (rzpSig) {
    const check = razorpay.checkWebhookSignature(raw, rzpSig);
    if (!check.ok) return { ok: false, reason: check.reason };
    let event;
    try {
      event = JSON.parse(raw.toString("utf8"));
    } catch {
      return { ok: false, reason: "bad_json" };
    }
    const payment = event?.payload?.payment?.entity;
    const rzpOrder = event?.payload?.order?.entity;
    return {
      ok: true,
      provider: "razorpay",
      eventType: String(event?.event || "unknown"),
      providerOrderId: payment?.order_id || rzpOrder?.id || null,
      aewaOrderId: rzpOrder?.receipt || payment?.notes?.aewaOrderId || null
    };
  }

  const check = cashfree.checkWebhookSignature(raw, headers["x-webhook-timestamp"], headers["x-webhook-signature"]);
  if (!check.ok) return { ok: false, reason: check.reason };
  let event;
  try {
    event = JSON.parse(raw.toString("utf8"));
  } catch {
    return { ok: false, reason: "bad_json" };
  }
  return {
    ok: true,
    provider: "cashfree",
    eventType: String(event?.type || "unknown"),
    ourOrderId: event?.data?.order?.order_id || null
  };
}

// Webhook event types that mean "re-check this order" for each provider.
const RECHECK_EVENTS = {
  cashfree: new Set(["PAYMENT_SUCCESS_WEBHOOK", "PAYMENT_FAILED_WEBHOOK", "PAYMENT_USER_DROPPED_WEBHOOK"]),
  razorpay: new Set(["payment.captured", "payment.failed", "order.paid"])
};
function isRecheckEvent(provider, type) {
  return RECHECK_EVENTS[provider]?.has(type) || false;
}

module.exports = {
  activeProvider, providerName, publicConfig, isConfigured,
  orderProvider, providerOrderIdOf, orderMode,
  createOrder, fetchOrderState, verifyWebhook, isRecheckEvent
};
