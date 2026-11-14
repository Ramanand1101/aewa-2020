// Online payment through Cashfree: an order is opened only for a valid
// request, the amount is fixed by the server, and nothing is recorded (no
// account, no payment) until Cashfree's own API says the order is PAID —
// then exactly once, whether the payer's return or the webhook gets there
// first. Cashfree is replaced by an in-memory fake; nothing leaves the process.
const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { db, start, stop, call, sentMail, baseUrl } = require("./helpers/app");

process.env.CASHFREE_APP_ID = "test-app-id";
process.env.CASHFREE_SECRET_KEY = "test-secret-key";
process.env.FRONTEND_URL = "https://site.example.test";
// Production mode, but every call still goes to the in-memory fake below.
process.env.CASHFREE_ENV = "production";
process.env.CASHFREE_API_BASE = "https://sandbox.cashfree.com/pg";

// --- fake Cashfree: orders by id, each with its payment attempts -----------
const cf = new Map();
const realFetch = global.fetch;
global.fetch = async (url, init = {}) => {
  const u = String(url);
  if (!u.startsWith("https://sandbox.cashfree.com/pg")) return realFetch(url, init);
  assert.equal(init.headers["x-client-id"], "test-app-id");
  const path = u.slice("https://sandbox.cashfree.com/pg".length);
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  if (init.method === "POST" && path === "/orders") {
    const body = JSON.parse(init.body);
    cf.set(body.order_id, { ...body, order_status: "ACTIVE", payments: [] });
    return json(200, { order_id: body.order_id, payment_session_id: `session_${body.order_id}`, order_status: "ACTIVE" });
  }
  const m = path.match(/^\/orders\/([^/]+)(\/payments)?$/);
  const order = m && cf.get(decodeURIComponent(m[1]));
  if (!order) return json(404, { message: "order not found" });
  return m[2] ? json(200, order.payments) : json(200, order);
};

function pay(orderId, { amount, status = "SUCCESS" } = {}) {
  const order = cf.get(orderId);
  const paid = amount ?? order.order_amount;
  order.payments.push({ cf_payment_id: 5550001, payment_status: status, payment_amount: paid, bank_reference: "431234567890" });
  if (status === "SUCCESS") order.order_status = "PAID";
}

let n = 0;
let district;
beforeEach(() => {
  for (const m of ["user", "payment", "paymentConfig", "district", "gatewayOrder", "campaign"]) db[m].rows.length = 0;
  sentMail.length = 0;
  cf.clear();
  db.paymentConfig.rows.push({ id: "singleton", joiningFees: { A: 2099, D: 899 }, vyawasthaFees: { A: 51 } });
  district = { id: "d-lko", name: "Lucknow", state: "Uttar Pradesh", division: "Lucknow" };
  db.district.rows.push(district);
});

before(start);
after(stop);

function form(extra = {}) {
  n++;
  return {
    name: `Online Member ${n}`, fatherOrHusbandName: "F", pan: `PQRST${String(5000 + n).slice(-4)}Z`, email: `online${n}@example.test`,
    phone: `8${String(400000000 + n)}`, password: "secret12", confirmPassword: "secret12", userType: "A",
    dob: "1990-01-01", gender: "Male", bloodGroup: "O_POS", nomineeName: "N", nomineeRelation: "R", nomineeMobile: "7000000000",
    designation: "TM", headQuarter: "Lucknow", companyName: "Agro Ltd", state: "Uttar Pradesh", address: "A", pincode: "226001",
    postingDistrict: district.id, referralSource: "friend", termsAccepted: true,
    ...extra
  };
}

const confirm = (orderId, secret) => call("POST", `/api/pg/orders/${orderId}/confirm`, { body: { secret } });
const tick = () => new Promise((resolve) => setImmediate(resolve));

describe("registration paid online", () => {
  test("a wrong form is refused before any order is opened", async () => {
    const r = await call("POST", "/api/pg/orders/registration", { body: form({ pincode: "12" }) });
    assert.equal(r.status, 400);
    assert.equal(cf.size, 0);
    assert.equal(db.gatewayOrder.rows.length, 0);
  });

  test("someone under 18 is refused before any order is opened", async () => {
    const tenYearsAgo = new Date();
    tenYearsAgo.setFullYear(tenYearsAgo.getFullYear() - 10);
    const r = await call("POST", "/api/pg/orders/registration", { body: form({ dob: tenYearsAgo.toISOString().slice(0, 10) }) });
    assert.equal(r.status, 400);
    assert.match(r.body.error, /18/);
    assert.equal(db.gatewayOrder.rows.length, 0);
  });

  test("an email/phone/PAN already registered is refused before paying", async () => {
    const f = form();
    db.user.rows.push({ id: "u-old", email: f.email, phone: "9999999999", pan: "ZZZZZ9999Z" });
    const r = await call("POST", "/api/pg/orders/registration", { body: f });
    assert.equal(r.status, 409);
    assert.equal(cf.size, 0);
  });

  test("the amount is the category's joining fee, whatever the browser sends", async () => {
    const r = await call("POST", "/api/pg/orders/registration", { body: form({ amount: 1, paymentAmount: 1 }) });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.amount, 2099);
    assert.equal(cf.get(r.body.orderId).order_amount, 2099);
    assert.equal(r.body.provider, "cashfree");
    assert.equal(r.body.checkout.paymentSessionId, `session_${r.body.orderId}`);
    assert.equal(cf.get(r.body.orderId).order_meta.return_url, `https://site.example.test/payment/status?order_id=${r.body.orderId}`);
    // The password is kept only as a hash until the account exists.
    const saved = db.gatewayOrder.rows[0];
    assert.ok(!JSON.stringify(saved.payload).includes("secret12"));
    assert.ok(saved.payload.passwordHash.startsWith("$2"));
  });

  test("no account until paid; then exactly one, bank-verified, and a login token only for the payer's browser", async () => {
    const f = form();
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: f });

    const unpaid = await confirm(started.orderId, started.secret);
    assert.equal(unpaid.status, 200);
    assert.equal(unpaid.body.status, "created");
    assert.equal(unpaid.body.attempt, "none");
    assert.equal(db.user.rows.length, 0);

    pay(started.orderId);
    const [a, b] = await Promise.all([confirm(started.orderId, started.secret), confirm(started.orderId, "wrong")]);
    await tick();
    const done = [a, b].find((r) => r.body.status === "fulfilled") || (await confirm(started.orderId, started.secret));
    assert.equal(done.body.status, "fulfilled");
    assert.equal(db.user.rows.length, 1);

    const user = db.user.rows[0];
    assert.equal(user.email, f.email);
    assert.equal(user.status, "pending");
    assert.equal(user.paymentBankVerified, true);
    assert.equal(user.paymentTransactionId, "431234567890");
    assert.equal(user.paymentAmount, 2099);
    const payments = db.payment.rows.filter((p) => p.purpose === "registration");
    assert.equal(payments.length, 1);
    assert.equal(payments[0].bankVerified, true);

    const again = await confirm(started.orderId, started.secret);
    assert.ok(again.body.token, "the browser holding the secret gets a token");
    assert.equal(again.body.membershipId, user.membershipId);
    const stranger = await confirm(started.orderId, "not-the-secret");
    assert.equal(stranger.body.token, undefined);
    assert.equal(db.user.rows.length, 1, "still exactly one account");

    const admin = sentMail.find((m) => m.kind === "newRegistrationAdmin");
    assert.equal(Object.fromEntries(admin.rows).Payment, "Paid online (Cashfree) — confirmed by the gateway");
    assert.ok(sentMail.some((m) => m.kind === "receipt" && m.to === f.email));
  });

  test("a failed attempt is reported as failed and records nothing", async () => {
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: form() });
    pay(started.orderId, { status: "FAILED" });
    const r = await confirm(started.orderId, started.secret);
    assert.equal(r.body.status, "created");
    assert.equal(r.body.attempt, "failed");
    assert.equal(db.user.rows.length, 0);
  });

  test("paid, but the account can't be created (email taken meanwhile): marked failed and admins alerted to refund", async () => {
    const f = form();
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: f });
    db.user.rows.push({ id: "u-race", email: f.email, phone: "9999999998", pan: "ZZZZZ9998Z", membershipId: "AEWA-A-0001" });
    pay(started.orderId);
    const r = await confirm(started.orderId, started.secret);
    assert.equal(r.body.status, "failed");
    assert.ok(r.body.error);
    await tick();
    assert.ok(sentMail.some((m) => m.kind === "adminAlert" && /refund/i.test(m.subject)));
  });

  test("an order whose paid amount doesn't match is not delivered", async () => {
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: form() });
    cf.get(started.orderId).order_amount = 1;
    pay(started.orderId, { amount: 1 });
    const r = await confirm(started.orderId, started.secret);
    assert.equal(r.body.status, "failed");
    assert.equal(db.user.rows.length, 0);
  });
});

describe("member payments online", () => {
  const member = () => ({
    id: "u-mem", name: "Member", email: "mem@example.test", phone: "+91 9000000011", pan: "AAAAA3333A", role: "member",
    status: "active", permissions: [], userType: "A", membershipId: "AEWA-A-0950", validUntil: new Date(Date.now() + 86400000), createdAt: new Date()
  });

  test("vyawastha: amount fixed to the fee, and paying renews the membership", async () => {
    const m = member();
    db.user.rows.push({ ...m });
    const r = await call("POST", "/api/pg/orders", { as: m, body: { purpose: "vyawastha", amount: 1 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.amount, 51);
    assert.equal(cf.get(r.body.orderId).customer_details.customer_phone, "9000000011");
    pay(r.body.orderId);
    const done = await confirm(r.body.orderId);
    assert.equal(done.body.status, "fulfilled");
    const row = db.payment.rows.find((p) => p.purpose === "vyawastha");
    assert.equal(row.bankVerified, true);
    assert.ok(db.user.rows[0].validUntil > m.validUntil, "renewed");
  });

  test("vyawastha is refused for a pending (not yet approved) member", async () => {
    const m = { ...member(), status: "pending" };
    db.user.rows.push({ ...m });
    const r = await call("POST", "/api/pg/orders", { as: m, body: { purpose: "vyawastha" } });
    assert.equal(r.status, 403);
  });

  test("a guest campaign donation is recorded with the guest's details", async () => {
    db.campaign.rows.push({ id: "c1", title: "Flood relief", status: "active" });
    const r = await call("POST", "/api/pg/orders/guest", {
      body: { campaignId: "c1", amount: 250, guestName: "Guest", guestPhone: "9876543210", guestEmail: "g@example.test" }
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    pay(r.body.orderId);
    await confirm(r.body.orderId);
    const row = db.payment.rows.find((p) => p.purpose === "campaign");
    assert.equal(row.guestEmail, "g@example.test");
    assert.equal(row.amount, 250);
    assert.equal(row.campaignId, "c1");
  });
});

describe("webhook", () => {
  const post = (body, headers) =>
    realFetch(baseUrl() + "/api/pg/webhook", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body });

  test("refuses a bad signature; a good one delivers the order", async () => {
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: form() });
    pay(started.orderId);
    const raw = JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: started.orderId, order_amount: 2099.0 } } });
    const ts = String(Date.now());

    const bad = await post(raw, { "x-webhook-timestamp": ts, "x-webhook-signature": "nope" });
    assert.equal(bad.status, 401);
    assert.equal(db.user.rows.length, 0);

    const sig = crypto.createHmac("sha256", "test-secret-key").update(ts + raw).digest("base64");
    const good = await post(raw, { "x-webhook-timestamp": ts, "x-webhook-signature": sig });
    assert.equal(good.status, 200);
    assert.equal(db.user.rows.length, 1);
    assert.equal(db.gatewayOrder.rows[0].status, "fulfilled");
  });

  // Signs like Cashfree: base64(HMAC-SHA256(timestamp + raw body bytes)).
  const sign = (raw, ts, secret = "test-secret-key") =>
    crypto.createHmac("sha256", secret).update(ts + raw).digest("base64");
  const sendSigned = (event, { secret, ts = String(Math.floor(Date.now() / 1000)) } = {}) => {
    const raw = JSON.stringify(event);
    return post(raw, { "x-webhook-timestamp": ts, "x-webhook-signature": sign(raw, ts, secret) });
  };
  const successEvent = (orderId, extra = {}) => ({
    type: "PAYMENT_SUCCESS_WEBHOOK",
    event_time: "2026-11-10T17:00:00+05:30",
    data: {
      order: { order_id: orderId, order_amount: 2099, order_currency: "INR" },
      payment: { cf_payment_id: 5550001, payment_status: "SUCCESS", payment_amount: 2099 },
      ...extra
    }
  });

  test("missing signature headers, a tampered body, or a different secret: 401 and nothing recorded", async () => {
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: form() });
    pay(started.orderId);
    const raw = JSON.stringify(successEvent(started.orderId));
    const ts = "1762770000";

    assert.equal((await post(raw, {})).status, 401);
    assert.equal((await post(raw, { "x-webhook-timestamp": ts })).status, 401);
    const tampered = raw.replace('"order_amount":2099', '"order_amount":1');
    assert.equal((await post(tampered, { "x-webhook-timestamp": ts, "x-webhook-signature": sign(raw, ts) })).status, 401);
    assert.equal((await post(raw, { "x-webhook-timestamp": "1762770001", "x-webhook-signature": sign(raw, ts) })).status, 401);
    assert.equal((await sendSigned(successEvent(started.orderId), { secret: "the-secure-id-secret" })).status, 401);

    assert.equal(db.user.rows.length, 0);
    assert.equal(db.payment.rows.length, 0);
    assert.equal(db.gatewayOrder.rows[0].status, "created");
  });

  test("the same success webhook arriving three times delivers once", async () => {
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: form() });
    pay(started.orderId);
    for (let i = 0; i < 3; i++) {
      assert.equal((await sendSigned(successEvent(started.orderId))).status, 200);
    }
    // ...and the payer's own return after that changes nothing either.
    assert.equal((await confirm(started.orderId, started.secret)).body.status, "fulfilled");

    assert.equal(db.user.rows.length, 1);
    assert.equal(db.payment.rows.length, 1);
    assert.equal(sentMail.filter((m) => m.kind === "receipt").length, 1);
    assert.equal(db.gatewayOrder.rows[0].status, "fulfilled");
  });

  test("failed and dropped webhooks are acknowledged and record nothing; the order stays open to retry", async () => {
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: form() });
    pay(started.orderId, { status: "FAILED" });
    const failed = { ...successEvent(started.orderId), type: "PAYMENT_FAILED_WEBHOOK" };
    const dropped = { ...successEvent(started.orderId), type: "PAYMENT_USER_DROPPED_WEBHOOK" };
    assert.equal((await sendSigned(failed)).status, 200);
    assert.equal((await sendSigned(dropped)).status, 200);
    assert.equal(db.user.rows.length, 0);
    assert.equal(db.gatewayOrder.rows[0].status, "created");
  });

  test("a forged 'success' webhook for an unpaid order records nothing (Cashfree's API is asked)", async () => {
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: form() });
    assert.equal((await sendSigned(successEvent(started.orderId))).status, 200);
    assert.equal(db.user.rows.length, 0);
    assert.equal(db.gatewayOrder.rows[0].status, "created");
  });

  test("the dashboard's test ping, unknown event types and unknown orders all get 200", async () => {
    assert.equal((await sendSigned({ type: "WEBHOOK", data: { test_object: { test_key: "test_value" } } })).status, 200);
    assert.equal((await sendSigned({ type: "REFUND_STATUS_WEBHOOK", data: { refund: { refund_id: "r1" } } })).status, 200);
    assert.equal((await sendSigned(successEvent("order_from_somewhere_else"))).status, 200);
    assert.equal(db.payment.rows.length, 0);
  });

  test("the signature is checked over the exact bytes, so non-ASCII (Hindi) text verifies", async () => {
    const ts = "1762770000";
    const raw = JSON.stringify({ type: "WEBHOOK", data: { note: "सदस्यता शुल्क" } });
    assert.equal((await post(raw, { "x-webhook-timestamp": ts, "x-webhook-signature": sign(raw, ts) })).status, 200);
  });

  test("a non-JSON content type is still verified from the raw bytes", async () => {
    const ts = "1762770000";
    const raw = JSON.stringify({ type: "WEBHOOK" });
    const r = await post(raw, { "Content-Type": "text/plain", "x-webhook-timestamp": ts, "x-webhook-signature": sign(raw, ts) });
    assert.equal(r.status, 200);
  });

  test("with no secret configured on the server, every webhook is refused", async () => {
    const saved = process.env.CASHFREE_SECRET_KEY;
    delete process.env.CASHFREE_SECRET_KEY;
    try {
      const ts = "1762770000";
      const raw = JSON.stringify({ type: "WEBHOOK" });
      assert.equal((await post(raw, { "x-webhook-timestamp": ts, "x-webhook-signature": sign(raw, ts) })).status, 401);
    } finally {
      process.env.CASHFREE_SECRET_KEY = saved;
    }
  });
});

describe("checkWebhookSignature", () => {
  const { checkWebhookSignature } = require("../src/lib/cashfree");
  const ts = "1762770000";
  const raw = Buffer.from('{"type":"PAYMENT_SUCCESS_WEBHOOK"}');
  const sig = crypto.createHmac("sha256", "test-secret-key").update(ts).update(raw).digest("base64");

  test("valid, invalid and missing cases, with a reason that never includes the secret", () => {
    assert.deepEqual(checkWebhookSignature(raw, ts, sig), { ok: true });
    assert.deepEqual(checkWebhookSignature(raw, ts, sig.slice(0, -2) + "AA"), { ok: false, reason: "mismatch" });
    assert.deepEqual(checkWebhookSignature(raw, ts, "short"), { ok: false, reason: "mismatch" });
    assert.deepEqual(checkWebhookSignature(raw, null, sig), { ok: false, reason: "missing_headers" });
    assert.deepEqual(checkWebhookSignature(Buffer.alloc(0), ts, sig), { ok: false, reason: "missing_headers" });
  });

  test("Cashfree's '.'-separated variant is accepted too", () => {
    const dotted = crypto.createHmac("sha256", "test-secret-key").update(ts + ".").update(raw).digest("base64");
    assert.equal(checkWebhookSignature(raw, ts, dotted).ok, true);
  });
});

test("in sandbox mode a payment is recorded but marked as test money and not bank-verified", async () => {
  process.env.CASHFREE_ENV = "sandbox";
  try {
    const { body: started } = await call("POST", "/api/pg/orders/registration", { body: form() });
    pay(started.orderId);
    assert.equal((await confirm(started.orderId, started.secret)).body.status, "fulfilled");
    const [payment] = db.payment.rows;
    assert.equal(payment.bankVerified, false);
    assert.match(payment.notes, /^SANDBOX TEST — no real money/);
    const adminMail = sentMail.find((m) => m.kind === "newRegistrationAdmin");
    assert.ok(adminMail.rows.some(([k, v]) => k === "Payment" && /SANDBOX TEST/.test(v)));
  } finally {
    process.env.CASHFREE_ENV = "production";
  }
});

test("the UPI message (order note) names the category and fits in 19 characters", async () => {
  const { body: reg } = await call("POST", "/api/pg/orders/registration", { body: form({ userType: "D", subHeadquarter: "Sadar" }) });
  assert.equal(cf.get(reg.orderId).order_note, "Registration Cat D");
  const member = { id: "u-note", name: "N", email: "n@example.test", phone: "9000000123", userType: "C", role: "member", status: "active", permissions: [], validUntil: new Date(Date.now() - 86400000), createdAt: new Date() };
  db.user.rows.push({ ...member });
  db.paymentConfig.rows[0].vyawasthaFees = { C: 51 };
  const { body: vya } = await call("POST", "/api/pg/orders", { as: member, body: { purpose: "vyawastha" } });
  assert.equal(cf.get(vya.orderId).order_note, "Vyawastha Cat C");
  const { body: don } = await call("POST", "/api/pg/orders", { as: member, body: { purpose: "donation", amount: 10 } });
  assert.equal(cf.get(don.orderId).order_note, "Donation Cat C");
  db.campaign.rows.push({ id: "c-en", title: "Help for Ramesh Kumar family", status: "active", raisedAmount: 0 });
  db.campaign.rows.push({ id: "c-hi", title: "उमाशंकर कुशवाहा सहयोग", status: "active", raisedAmount: 0 });
  const { body: en } = await call("POST", "/api/pg/orders", { as: member, body: { purpose: "campaign", campaignId: "c-en", amount: 10 } });
  const { body: hi } = await call("POST", "/api/pg/orders/guest", {
    body: { campaignId: "c-hi", amount: 10, guestName: "G", guestPhone: "9000000124", guestEmail: "g@example.test" }
  });
  assert.equal(cf.get(en.orderId).order_note, "Sahyog Help for Ram");
  assert.equal(cf.get(hi.orderId).order_note, "Sahyog Campaign");
  for (const id of [reg.orderId, vya.orderId, don.orderId, en.orderId, hi.orderId]) {
    assert.ok(cf.get(id).order_note.length <= 19, cf.get(id).order_note);
  }
});

test("with no Cashfree keys the gateway is off", async () => {
  const saved = process.env.CASHFREE_APP_ID;
  delete process.env.CASHFREE_APP_ID;
  try {
    const r = await call("POST", "/api/pg/orders/registration", { body: form() });
    assert.equal(r.status, 503);
  } finally {
    process.env.CASHFREE_APP_ID = saved;
  }
});
