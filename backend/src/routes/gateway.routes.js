const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const prisma = require("../prisma");
const { requireAuth, signToken } = require("../middleware/auth");
const cashfree = require("../lib/cashfree");
const { createOriginCheck, PRODUCTION_FRONTEND } = require("../config/cors");
const { joiningFeeFor, nextExpiryDate, isRenewalEligible, vyawasthaFeeFor, MAX_PAYMENT_AMOUNT } = require("../lib/membership");
const { purposeLabel, vyawasthaCheck } = require("../lib/paymentRules");
const {
  registrationFormError, pickRegistrationForm, accountExists, createRegisteredMember, userResponse, ACCOUNT_EXISTS
} = require("../lib/memberRegistration");
const { sendReceiptEmail, sendAdminAlertEmail } = require("../lib/mailer");

// Online payment through Cashfree, for every kind of payment the site takes.
//
//   1. POST /orders/...   — checks everything that can be checked before
//      paying (the sign-up form, renewal eligibility, the campaign), fixes the
//      amount server-side, saves a GatewayOrder and opens a Cashfree order.
//      The browser gets the payment_session_id and goes to Cashfree.
//   2. The payer comes back to /payment/status?order_id=… on the site, which
//      calls POST /orders/:id/confirm; Cashfree also calls POST /webhook.
//      Both just run fulfillOrder(), which asks Cashfree's API whether the
//      order is PAID and only then records the payment (and, for a
//      registration, creates the account) — once, however often it's called.

const router = express.Router();
const isAllowedOrigin = createOriginCheck();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// A "processing" claim older than this is assumed to have crashed mid-way
// and may be picked up again.
const STALE_CLAIM_MS = 5 * 60 * 1000;
const NOT_ENABLED = "ऑनलाइन भुगतान अभी उपलब्ध नहीं है। (Online payment is not available right now.)";

const sha256 = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const digits10 = (phone) => String(phone || "").replace(/\D/g, "").slice(-10);

function newOrderId(purpose) {
  return `aewa_${purpose.slice(0, 3)}_${Date.now().toString(36)}_${crypto.randomBytes(5).toString("hex")}`;
}

// Back to the site the payer started from (custom domain or vercel.app), if
// it's one of ours; else the configured frontend.
function returnUrl(req, orderId) {
  const origin = req.get("origin");
  const front = origin && isAllowedOrigin(origin) ? origin : String(process.env.FRONTEND_URL || PRODUCTION_FRONTEND).replace(/\/+$/, "");
  return `${front}/payment/status?order_id=${orderId}`;
}

// Cashfree only accepts an https notify URL, so none is sent in local dev
// (the payer's return to the site still confirms the payment).
function notifyUrl() {
  const api = process.env.PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "https://api.aewa2020.org.in" : "");
  return api.startsWith("https://") ? `${api.replace(/\/+$/, "")}/api/pg/webhook` : undefined;
}

// The order note becomes the payer's UPI "message", which UPI apps cut off
// at about 19 characters ("Registration - Category D" showed as
// "Registration Catego") and which only reliably carries plain English
// letters/digits — so each one is short and says what the payment was for.
const NOTE_MAX = 19;
const plainText = (v) => String(v || "").replace(/[^A-Za-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const ORDER_NOTE = {
  registration: (cat) => `Registration Cat ${cat}`, // "Registration Cat D"
  vyawastha: (cat) => `Vyawastha Cat ${cat}`, // "Vyawastha Cat D"
  donation: (cat) => (cat ? `Donation Cat ${cat}` : "AEWA Donation"), // "Donation Cat D"
  // "Sahyog <campaign title>" when the title is in English ("Sahyog Ramesh
  // Kumar"); a Hindi-only title can't go in a UPI message, so just
  // "Sahyog Campaign".
  campaign: (campaign) => {
    const title = plainText(campaign?.title);
    return title ? `Sahyog ${title}`.slice(0, NOTE_MAX).trim() : "Sahyog Campaign";
  }
};

// Saves the order, opens it at Cashfree, and answers the browser with what
// it needs to start checkout.
async function openOrder(req, res, { purpose, amount, userId = null, campaignId = null, payload = null, customer, note }) {
  const id = newOrderId(purpose);
  const secret = crypto.randomBytes(24).toString("hex");
  await prisma.gatewayOrder.create({
    data: { id, purpose, amount, userId, campaignId, payload, secretHash: sha256(secret) }
  });
  let cf;
  try {
    cf = await cashfree.createOrder({ orderId: id, amount, customer, returnUrl: returnUrl(req, id), notifyUrl: notifyUrl(), note });
  } catch (err) {
    console.error("[Gateway] create order failed:", err.message);
    await prisma.gatewayOrder.update({ where: { id }, data: { status: "failed", error: err.message } }).catch(() => {});
    return res.status(502).json({ error: "भुगतान शुरू नहीं हो सका, कृपया पुनः प्रयास करें। (Could not start the payment, please try again.)" });
  }
  console.log(`[Gateway] order ${id} created (${purpose}, ₹${amount})`);
  res.json({ orderId: id, paymentSessionId: cf.payment_session_id, mode: cashfree.mode(), secret, amount });
}

function requireGateway(_req, res, next) {
  if (!cashfree.isConfigured()) return res.status(503).json({ error: NOT_ENABLED });
  next();
}

// Public: pay the joining fee for a new registration. The whole form is
// checked now, so nobody pays and then finds out their form was wrong.
router.post("/orders/registration", requireGateway, async (req, res) => {
  try {
    const body = req.body || {};
    const formError = registrationFormError(body);
    if (formError) return res.status(400).json({ error: formError });
    if (await accountExists(body)) return res.status(409).json({ error: ACCOUNT_EXISTS });
    const fee = await joiningFeeFor(body.userType);
    if (!(fee > 0)) return res.status(400).json({ error: "इस श्रेणी का शुल्क तय नहीं है। (No joining fee is set for this category.)" });

    const form = pickRegistrationForm(body);
    const passwordHash = await bcrypt.hash(body.password, 10);
    await openOrder(req, res, {
      purpose: "registration",
      amount: fee,
      payload: { form, passwordHash },
      customer: { id: `reg${digits10(form.phone)}`, name: form.name, email: form.email, phone: digits10(form.phone) },
      note: ORDER_NOTE.registration(form.userType)
    });
  } catch (err) {
    console.error("[Gateway] registration order failed:", err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

function amountError(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n < 1 || n > MAX_PAYMENT_AMOUNT) return "कृपया सही राशि दर्ज करें। (Please enter a valid amount.)";
  return null;
}

async function activeCampaign(campaignId) {
  if (!campaignId) return null;
  const campaign = await prisma.campaign.findUnique({ where: { id: String(campaignId) } });
  return campaign && campaign.status === "active" ? campaign : null;
}

// Logged-in member: vyawastha renewal (amount fixed to the fee), a donation
// or a campaign donation (amount of their choosing).
router.post("/orders", requireGateway, requireAuth, async (req, res) => {
  try {
    const { purpose, amount, campaignId } = req.body || {};
    const member = await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, name: true, email: true, phone: true, userType: true } });
    if (!member) return res.status(401).json({ error: "Unauthorized" });
    const customer = { id: member.id, name: member.name, email: member.email, phone: digits10(member.phone) };

    if (purpose === "vyawastha") {
      const check = await vyawasthaCheck(member.id);
      if (check.error) return res.status(check.status).json({ error: check.error });
      if (!(check.fee > 0)) return res.status(400).json({ error: "व्यवस्था शुल्क तय नहीं है। (No vyawastha fee is set.)" });
      return openOrder(req, res, { purpose, amount: check.fee, userId: member.id, customer, note: ORDER_NOTE.vyawastha(member.userType) });
    }
    if (purpose === "donation" || purpose === "campaign") {
      const error = amountError(amount);
      if (error) return res.status(400).json({ error });
      let campaign = null;
      if (purpose === "campaign") {
        campaign = await activeCampaign(campaignId);
        if (!campaign) return res.status(400).json({ error: "This campaign is no longer accepting donations." });
      }
      return openOrder(req, res, {
        purpose,
        amount: Math.round(Number(amount) * 100) / 100,
        userId: member.id,
        campaignId: campaign?.id || null,
        customer,
        note: purpose === "campaign" ? ORDER_NOTE.campaign(campaign) : ORDER_NOTE.donation(member.userType)
      });
    }
    res.status(400).json({ error: "purpose must be one of: vyawastha, donation, campaign" });
  } catch (err) {
    console.error("[Gateway] member order failed:", err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

// Public: a non-member donates to a campaign.
router.post("/orders/guest", requireGateway, async (req, res) => {
  try {
    const { campaignId, amount, guestName, guestPhone, guestEmail } = req.body || {};
    const campaign = await activeCampaign(campaignId);
    if (!campaign) return res.status(400).json({ error: "This campaign is no longer accepting donations." });
    const name = String(guestName || "").trim();
    const phone = digits10(guestPhone);
    const email = String(guestEmail || "").trim();
    if (!name || !email || name.length > 100 || email.length > 200 || !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: "कृपया नाम और सही ईमेल भरें (Please fill in your name and a valid email)." });
    }
    if (phone.length !== 10) return res.status(400).json({ error: "मोबाइल नंबर 10 अंकों का होना चाहिए." });
    const error = amountError(amount);
    if (error) return res.status(400).json({ error });
    await openOrder(req, res, {
      purpose: "campaign",
      amount: Math.round(Number(amount) * 100) / 100,
      campaignId: campaign.id,
      payload: { guestName: name, guestPhone: phone, guestEmail: email },
      customer: { id: `guest${phone}`, name, email, phone },
      note: ORDER_NOTE.campaign(campaign)
    });
  } catch (err) {
    console.error("[Gateway] guest order failed:", err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

// Records a confirmed payment for whatever the order was for. Returns the
// fields to save on the order; throws if it can't be done (a registration
// whose email/phone/PAN got taken meanwhile) — the money then needs a refund.
async function deliver(order, { amount, transactionId, cfPaymentId }) {
  // Sandbox payments are test money: still recorded (so the whole flow can
  // be tried), but marked so they're easy to find and never bank-verified.
  const sandbox = cashfree.mode() !== "production";
  const notes = `${sandbox ? "SANDBOX TEST — no real money. " : ""}Paid online (Cashfree) — order ${order.id}, payment ${cfPaymentId}`;

  if (order.purpose === "registration") {
    const { form, passwordHash } = order.payload || {};
    const { user, registrationPayment } = await createRegisteredMember(form, passwordHash, {
      amount,
      transactionId,
      bankVerified: !sandbox,
      method: "cashfree",
      sandbox,
      notes
    });
    return { userId: user.id, paymentId: registrationPayment?.id || null };
  }

  let campaign = null;
  if (order.campaignId) campaign = await prisma.campaign.findUnique({ where: { id: order.campaignId } });
  const guest = order.userId ? null : order.payload || {};
  const payment = await prisma.payment.create({
    data: {
      userId: order.userId,
      purpose: order.purpose,
      transactionId,
      amount,
      bankVerified: !sandbox,
      notes,
      campaignId: order.campaignId,
      ...(guest ? { guestName: guest.guestName, guestPhone: guest.guestPhone, guestEmail: guest.guestEmail } : {})
    }
  });

  // A confirmed vyawastha payment renews the membership straight away — the
  // same thing a matched bank SMS does (bankSms.routes.js), for an eligible
  // member paying at least the fee.
  let validUntil;
  if (order.purpose === "vyawastha") {
    const member = await prisma.user.findUnique({ where: { id: order.userId }, select: { status: true, validUntil: true, userType: true } });
    if (isRenewalEligible(member) && amount >= (await vyawasthaFeeFor(member.userType))) {
      validUntil = nextExpiryDate();
      await prisma.user.update({ where: { id: order.userId }, data: { validUntil, status: "active", lastContributionAt: new Date() } });
    }
  } else if (order.purpose === "donation") {
    await prisma.user.update({ where: { id: order.userId }, data: { lastContributionAt: new Date() } });
  }

  const donor = guest
    ? { name: guest.guestName, email: guest.guestEmail }
    : await prisma.user.findUnique({ where: { id: order.userId }, select: { name: true, email: true } });
  if (donor?.email) {
    sendReceiptEmail({
      to: donor.email,
      name: donor.name,
      amount,
      label: purposeLabel(order.purpose, campaign),
      transactionId,
      srNo: payment.srNo,
      ...(validUntil ? { validUntil } : {})
    }).catch((err) => console.error("[Gateway] receipt email failed:", err));
  }
  return { paymentId: payment.id };
}

// Asks Cashfree about the order and, if it's paid, delivers it — exactly
// once. Safe to call any number of times, from anywhere. Returns the order
// row (as it now stands) plus, while unpaid, what Cashfree said about the
// latest attempt.
async function fulfillOrder(orderId) {
  const order = await prisma.gatewayOrder.findUnique({ where: { id: String(orderId) } });
  if (!order) return null;
  if (["fulfilled", "failed", "expired"].includes(order.status)) return { order };

  const cfOrder = await cashfree.getOrder(order.id);
  if (cfOrder.order_status === "EXPIRED" || cfOrder.order_status === "TERMINATED") {
    const { count } = await prisma.gatewayOrder.updateMany({ where: { id: order.id, status: "created" }, data: { status: "expired" } });
    if (count) console.log(`[Gateway] order ${order.id} -> expired`);
    return { order: await prisma.gatewayOrder.findUnique({ where: { id: order.id } }) };
  }
  if (cfOrder.order_status !== "PAID") {
    // Not paid (yet): was the last attempt still going, or did it fail?
    return { order, attempt: await cashfreeAttempts(order.id) };
  }

  const claimed = await prisma.gatewayOrder.updateMany({
    where: {
      id: order.id,
      OR: [{ status: "created" }, { status: "processing", updatedAt: { lt: new Date(Date.now() - STALE_CLAIM_MS) } }]
    },
    data: { status: "processing", updatedAt: new Date() }
  });
  // Someone else (the webhook or another tab) is delivering it right now.
  if (!claimed.count) return { order: await prisma.gatewayOrder.findUnique({ where: { id: order.id } }) };

  let paid = null;
  try {
    paid = await cashfree.getSuccessfulPayment(order.id);
    const amount = Number(paid?.payment_amount ?? cfOrder.order_amount);
    if (!paid || Math.abs(Number(cfOrder.order_amount) - order.amount) > 0.001 || amount + 0.001 < order.amount) {
      throw new Error(`Paid amount doesn't match the order (expected ₹${order.amount}, Cashfree says ₹${cfOrder.order_amount})`);
    }
    const cfPaymentId = String(paid.cf_payment_id);
    const bankRef = paid.bank_reference && paid.bank_reference !== "NA" ? String(paid.bank_reference) : null;
    const transactionId = bankRef || cfPaymentId;
    const result = await deliver(order, { amount, transactionId, cfPaymentId });
    await prisma.gatewayOrder.update({
      where: { id: order.id },
      data: { status: "fulfilled", cfPaymentId, transactionId, error: null, ...result }
    });
    console.log(`[Gateway] order ${order.id} -> fulfilled (paid, payment ${cfPaymentId})`);
  } catch (err) {
    console.error(`[Gateway] order ${order.id} -> failed (paid but not recorded):`, err.message);
    const message = err.status === 409 ? err.message : String(err.message || err).slice(0, 500);
    await prisma.gatewayOrder.update({
      where: { id: order.id },
      data: { status: "failed", error: message, ...(paid ? { cfPaymentId: String(paid.cf_payment_id) } : {}) }
    });
    // Money was taken but nothing was recorded — a person has to look.
    sendAdminAlertEmail({
      subject: "Online payment received but not recorded — refund or fix needed",
      intro: "Cashfree confirmed this payment, but the website could not complete what it was for. Please check and refund it from the Cashfree dashboard if needed.",
      rows: [
        ["Order", order.id],
        ["For", order.purpose],
        ["Amount", `₹${Number(order.amount).toLocaleString("en-IN")}`],
        ["Payer", order.payload?.form ? `${order.payload.form.name} (${order.payload.form.phone}, ${order.payload.form.email})` : order.payload?.guestName || order.userId || "—"],
        ["Problem", message]
      ]
    }).catch((e) => console.error("[Gateway] alert email failed:", e));
  }
  return { order: await prisma.gatewayOrder.findUnique({ where: { id: order.id } }) };
}

// "pending" while a payment is still in flight, "failed" when every attempt
// failed or was abandoned, "none" when nothing was tried.
async function cashfreeAttempts(orderId) {
  try {
    const list = await cashfree.getPayments(orderId);
    if (!list.length) return "none";
    return list.some((p) => p.payment_status === "PENDING" || p.payment_status === "NOT_ATTEMPTED") ? "pending" : "failed";
  } catch {
    return "pending";
  }
}

// Public: the payer's browser, back from Cashfree. The order ID alone says
// nothing private; the login token for a new registration is only handed to
// the browser that holds the order's secret.
router.post("/orders/:id/confirm", requireGateway, async (req, res) => {
  try {
    const result = await fulfillOrder(req.params.id);
    if (!result) return res.status(404).json({ error: "Order not found" });
    const { order, attempt } = result;
    const out = { orderId: order.id, purpose: order.purpose, amount: order.amount, status: order.status, attempt: attempt || null };
    if (order.status === "failed") out.error = order.error;
    if (order.campaignId) out.campaignId = order.campaignId;

    if (order.status === "fulfilled") {
      out.transactionId = order.transactionId;
      if (order.paymentId) {
        const payment = await prisma.payment.findUnique({ where: { id: order.paymentId }, select: { srNo: true } });
        out.srNo = payment?.srNo ?? null;
      }
      if (order.purpose === "registration" && order.userId) {
        const user = await prisma.user.findUnique({ where: { id: order.userId } });
        out.membershipId = user?.membershipId || null;
        const secret = String(req.body?.secret || "");
        if (user && secret && sha256(secret) === order.secretHash) {
          out.token = signToken(user);
          out.user = userResponse(user);
        }
      }
    }
    res.json(out);
  } catch (err) {
    console.error("[Gateway] confirm failed:", err);
    res.status(502).json({ error: "भुगतान की स्थिति अभी नहीं मिल सकी, कृपया थोड़ी देर में पुनः प्रयास करें। (Could not check the payment right now, please retry shortly.)" });
  }
});

// Cashfree's server-to-server notice. No login/token — it's authenticated by
// its signature alone, checked over the raw bytes (server.js mounts
// webhookBody, below, ahead of the JSON parser for this path). Even a valid
// one only triggers the same API re-check the payer's return does, so a
// replayed or duplicated webhook changes nothing: fulfillOrder() delivers an
// order at most once.
const WEBHOOK_EVENTS = new Set(["PAYMENT_SUCCESS_WEBHOOK", "PAYMENT_FAILED_WEBHOOK", "PAYMENT_USER_DROPPED_WEBHOOK"]);
const webhookBody = express.raw({ type: () => true, limit: "1mb" });

router.post("/webhook", async (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const check = cashfree.checkWebhookSignature(raw, req.get("x-webhook-timestamp"), req.get("x-webhook-signature"));
  if (!check.ok) {
    console.warn(`[Gateway] webhook rejected: signature ${check.reason}`);
    return res.status(401).json({ error: "Bad signature" });
  }

  let event;
  try {
    event = JSON.parse(raw.toString("utf8"));
  } catch {
    console.warn("[Gateway] webhook signature ok but body isn't JSON — ignored");
    return res.json({ ok: true });
  }
  const type = String(event?.type || "unknown");
  const orderId = event?.data?.order?.order_id;
  const cfPaymentId = event?.data?.payment?.cf_payment_id;
  console.log(`[Gateway] webhook ${type} order=${orderId || "-"} payment=${cfPaymentId || "-"} signature=ok`);

  // Dashboard test pings and events we didn't subscribe to: acknowledged.
  if (!WEBHOOK_EVENTS.has(type) || !orderId) return res.json({ ok: true });

  try {
    // Success, failure or drop — all just mean "re-check this order": only
    // Cashfree's own API saying PAID gets anything recorded, and a failed
    // or dropped attempt leaves the order open for the payer to retry.
    const result = await fulfillOrder(orderId);
    console.log(`[Gateway] webhook order=${orderId} -> ${result ? result.order.status : "not ours (e.g. a dashboard test)"}`);
  } catch (err) {
    console.error(`[Gateway] webhook order=${orderId} re-check failed (Cashfree will retry):`, err.message);
    return res.status(500).json({ error: "Retry later" });
  }
  res.json({ ok: true });
});

module.exports = router;
module.exports.fulfillOrder = fulfillOrder;
module.exports.webhookBody = webhookBody;
