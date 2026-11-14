// Online payment through Razorpay, driven by the PAYMENT_GATEWAY switch. Same
// guarantees as the Cashfree flow: the amount is fixed by the server and
// nothing is recorded until Razorpay's own API says the order is paid — then
// exactly once. Razorpay is replaced by an in-memory fake; nothing leaves the
// process. (This file runs in its own process, so its env + fetch override
// don't touch the Cashfree suite.)
const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { db, start, stop, call, sentMail, baseUrl } = require("./helpers/app");

process.env.PAYMENT_GATEWAY = "razorpay";
process.env.RAZORPAY_KEY_ID = "rzp_live_testkey"; // rzp_live_ → production mode
process.env.RAZORPAY_KEY_SECRET = "rzp-secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "wh-secret";
process.env.RAZORPAY_API_BASE = "https://api.razorpay.test/v1";
process.env.FRONTEND_URL = "https://site.example.test";

// --- fake Razorpay: orders by id, each with its payment attempts -----------
const API = "https://api.razorpay.test/v1";
const orders = new Map();
let seq = 0;
const realFetch = global.fetch;
global.fetch = async (url, init = {}) => {
  const u = String(url);
  if (!u.startsWith(API)) return realFetch(url, init);
  assert.ok(String(init.headers.Authorization || "").startsWith("Basic "));
  const path = u.slice(API.length);
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  if (init.method === "POST" && path === "/orders") {
    const body = JSON.parse(init.body);
    const id = `order_${++seq}`;
    orders.set(id, { id, amount: body.amount, amount_paid: 0, currency: body.currency, receipt: body.receipt, notes: body.notes, status: "created", payments: [] });
    return json(200, orders.get(id));
  }
  const m = path.match(/^\/orders\/([^/]+)(\/payments)?$/);
  const order = m && orders.get(decodeURIComponent(m[1]));
  if (!order) return json(404, { error: { description: "order not found" } });
  return m[2] ? json(200, { count: order.payments.length, items: order.payments }) : json(200, order);
};

// Mark an order captured (or failed) at the fake, like a real UPI payment.
function pay(rzpOrderId, { amount, status = "captured", rrn = "431299887766" } = {}) {
  const order = orders.get(rzpOrderId);
  const paise = amount != null ? Math.round(amount * 100) : order.amount;
  order.payments.push({ id: `pay_${rzpOrderId}`, status, amount: paise, acquirer_data: { rrn } });
  if (status === "captured") {
    order.status = "paid";
    order.amount_paid = paise;
  }
}

let n = 0;
let district;
beforeEach(() => {
  for (const m of ["user", "payment", "paymentConfig", "district", "gatewayOrder", "campaign"]) db[m].rows.length = 0;
  sentMail.length = 0;
  orders.clear();
  db.paymentConfig.rows.push({ id: "singleton", joiningFees: { A: 2099, D: 899 }, vyawasthaFees: { A: 51 } });
  district = { id: "d-lko", name: "Lucknow", state: "Uttar Pradesh", division: "Lucknow" };
  db.district.rows.push(district);
});

before(start);
after(stop);

function form(extra = {}) {
  n++;
  return {
    name: `RZP Member ${n}`, fatherOrHusbandName: "F", pan: `PQRST${String(6000 + n).slice(-4)}Z`, email: `rzp${n}@example.test`,
    phone: `8${String(500000000 + n)}`, password: "secret12", confirmPassword: "secret12", userType: "A",
    dob: "1990-01-01", gender: "Male", bloodGroup: "O_POS", nomineeName: "N", nomineeRelation: "R", nomineeMobile: "7000000000",
    designation: "TM", headQuarter: "Lucknow", companyName: "Agro Ltd", state: "Uttar Pradesh", address: "A", pincode: "226001",
    postingDistrict: district.id, referralSource: "friend", termsAccepted: true,
    ...extra
  };
}

const confirm = (orderId, secret) => call("POST", `/api/pg/orders/${orderId}/confirm`, { body: { secret } });
const rzpOrderIdOf = (ourId) => db.gatewayOrder.rows.find((o) => o.id === ourId).payload._gw.providerOrderId;

describe("payment gateway switch", () => {
  test("the active gateway is Razorpay, and its public config carries the key", () => {
    const gw = require("../src/lib/paymentGateway");
    assert.equal(gw.activeProvider(), "razorpay");
    assert.equal(gw.isConfigured(), true);
    const cfg = gw.publicConfig();
    assert.deepEqual(cfg, { enabled: true, provider: "razorpay", mode: "production", keyId: "rzp_live_testkey" });
  });
});

describe("registration paid online (Razorpay)", () => {
  test("an order opens with Razorpay checkout details and the amount fixed by the server", async () => {
    const r = await call("POST", "/api/pg/orders/registration", { body: form({ amount: 1 }) });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.amount, 2099);
    assert.equal(r.body.provider, "razorpay");
    assert.equal(r.body.checkout.keyId, "rzp_live_testkey");
    assert.ok(r.body.checkout.razorpayOrderId.startsWith("order_"));
    // The order remembers which gateway opened it, and the password is only a hash.
    const saved = db.gatewayOrder.rows[0];
    assert.equal(saved.payload._gw.provider, "razorpay");
    assert.equal(saved.payload._gw.providerOrderId, r.body.checkout.razorpayOrderId);
    assert.ok(!JSON.stringify(saved.payload).includes("secret12"));
    assert.ok(saved.payload.passwordHash.startsWith("$2"));
    // No account exists until the payment is confirmed.
    assert.equal(db.user.rows.length, 0);
  });

  test("confirm before payment doesn't create an account", async () => {
    const r = await call("POST", "/api/pg/orders/registration", { body: form() });
    const out = await confirm(r.body.orderId, r.body.secret);
    assert.equal(out.body.status, "created");
    assert.equal(db.user.rows.length, 0);
  });

  test("once Razorpay captures the payment, confirm creates the account exactly once", async () => {
    const r = await call("POST", "/api/pg/orders/registration", { body: form() });
    pay(rzpOrderIdOf(r.body.orderId));
    const out = await confirm(r.body.orderId, r.body.secret);
    assert.equal(out.body.status, "fulfilled");
    assert.equal(out.body.transactionId, "431299887766"); // the RRN, not the payment id
    assert.ok(out.body.token, "the paying browser gets a login token");
    assert.equal(db.user.rows.length, 1);
    const payment = db.payment.rows.find((p) => p.purpose === "registration");
    assert.equal(payment.bankVerified, true); // live mode (rzp_live_)
    assert.match(payment.notes, /Razorpay/);
    // Idempotent: confirming again doesn't make a second account.
    await confirm(r.body.orderId, r.body.secret);
    assert.equal(db.user.rows.length, 1);
  });

  test("paying less than the fee is rejected and alerts admins to refund", async () => {
    const r = await call("POST", "/api/pg/orders/registration", { body: form() });
    pay(rzpOrderIdOf(r.body.orderId), { amount: 1 });
    const out = await confirm(r.body.orderId, r.body.secret);
    assert.equal(out.body.status, "failed");
    assert.equal(db.user.rows.length, 0);
    assert.ok(sentMail.some((m) => m.kind === "adminAlert"));
  });
});

describe("Razorpay webhook", () => {
  const post = (raw, headers) =>
    realFetch(baseUrl() + "/api/pg/webhook", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: raw });
  const sign = (raw, secret = "wh-secret") => crypto.createHmac("sha256", secret).update(raw).digest("hex");

  function capturedEvent(ourId, rzpOrderId) {
    return JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: { entity: { id: "pay_x", order_id: rzpOrderId, notes: { aewaOrderId: ourId } } },
        order: { entity: { id: rzpOrderId, receipt: ourId } }
      }
    });
  }

  test("a validly signed captured webhook fulfils the order; a bad signature is rejected", async () => {
    const r = await call("POST", "/api/pg/orders/registration", { body: form() });
    const rzpId = rzpOrderIdOf(r.body.orderId);
    pay(rzpId);
    const raw = capturedEvent(r.body.orderId, rzpId);

    const bad = await post(raw, { "x-razorpay-signature": "nope" });
    assert.equal(bad.status, 401);
    assert.equal(db.user.rows.length, 0);

    const good = await post(raw, { "x-razorpay-signature": sign(raw) });
    assert.equal(good.status, 200);
    assert.equal(db.user.rows.length, 1);
  });

  test("a webhook with no signature header is rejected", async () => {
    const raw = capturedEvent("whatever", "order_x");
    assert.equal((await post(raw, {})).status, 401);
  });
});
