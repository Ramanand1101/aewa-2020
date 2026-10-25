// Regression tests for the third remediation round (docs/aewa-website-audit.md):
// SEC-06 (server-side payment proof checks), SEC-07 (token expiry and
// revocation on password change), SEC-11 (guest receipt relay).
// All data is synthetic and in-memory.
const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { db, start, stop, call, tokenFor, SRC, SCREENSHOT_URL, sentMail } = require("./helpers/app");

const DAY = 24 * 60 * 60 * 1000;
let member;
let n = 0;

beforeEach(() => {
  for (const m of ["user", "payment", "campaign", "paymentConfig", "district"]) db[m].rows.length = 0;
  sentMail.length = 0;
  db.paymentConfig.rows.push({ id: "singleton", joiningFees: { A: 2099, D: 899 }, vyawasthaFees: { A: 51 } });
  db.campaign.rows.push({ id: "c1", title: "Flood relief", status: "active", createdAt: new Date() });
  member = {
    id: "u-mem", name: "Member", email: "member@example.test", phone: "9000000001", pan: "ABCDE1234F", userType: "A",
    role: "member", status: "active", permissions: [], membershipId: "AEWA-A-1000", validUntil: new Date(Date.now() + 200 * DAY),
    passwordHash: bcrypt.hashSync("old-password", 4), paymentTransactionIdCandidates: [], createdAt: new Date()
  };
  db.user.rows.push({ ...member });
});

before(start);
after(stop);

function registration(extra = {}) {
  n++;
  return {
    name: `New ${n}`, fatherOrHusbandName: "F", pan: `PQRST${String(2000 + n).slice(-4)}Z`, email: `reg${n}@example.test`,
    phone: `8${String(200000000 + n)}`, password: "secret12", confirmPassword: "secret12", userType: "A",
    dob: "1990-01-01", gender: "Male", bloodGroup: "O_POS", nomineeName: "N", nomineeRelation: "R", nomineeMobile: "7000000000",
    designation: "TM", headQuarter: "Lucknow", companyName: "C", state: "Uttar Pradesh", address: "A", pincode: "226001",
    referralSource: "friend", termsAccepted: true, paymentScreenshotUrl: SCREENSHOT_URL,
    paymentTransactionId: `T${Date.now()}${n}`, paymentAmount: 2099, paymentOcrVerified: true,
    ...extra
  };
}

describe("SEC-06 — registration payment proof is checked on the server", () => {
  test("amount below the configured joining fee is rejected", async () => {
    const r = await call("POST", "/api/auth/register", { body: registration({ paymentAmount: 99 }) });
    assert.equal(r.status, 400);
    assert.equal(db.user.rows.length, 1);
  });

  for (const [label, amount] of [["missing", undefined], ["zero", 0], ["not a number", "abc"], ["implausibly large", 50000000]]) {
    test(`${label} amount is rejected`, async () => {
      const r = await call("POST", "/api/auth/register", { body: registration({ paymentAmount: amount }) });
      assert.equal(r.status, 400);
    });
  }

  test("a screenshot URL that this API didn't store is rejected", async () => {
    for (const url of [
      "https://evil.example.com/fake.jpg",
      "https://test-project.supabase.co/storage/v1/object/public/aewa/gallery/1700000000000-0123456789ab.jpg",
      `${SCREENSHOT_URL}?x=1`
    ]) {
      const r = await call("POST", "/api/auth/register", { body: registration({ paymentScreenshotUrl: url }) });
      assert.equal(r.status, 400, url);
    }
  });

  test("a valid registration stores the checked amount; only a real boolean counts as an OCR hint", async () => {
    const ok = await call("POST", "/api/auth/register", { body: registration({ paymentAmount: "2099" }) });
    assert.equal(ok.status, 200);
    const created = db.user.rows.find((u) => u.membershipId === ok.body.user.membershipId);
    assert.equal(created.paymentAmount, 2099);
    assert.equal(created.paymentOcrVerified, true);
    assert.equal(created.paymentBankVerified ?? false, false);

    const str = await call("POST", "/api/auth/register", { body: registration({ paymentOcrVerified: "yes" }) });
    assert.equal(str.status, 200);
    assert.equal(db.user.rows.find((u) => u.membershipId === str.body.user.membershipId).paymentOcrVerified, false);
  });

  test("the fee is per category", async () => {
    const r = await call("POST", "/api/auth/register", {
      body: registration({ userType: "D", subHeadquarter: "Tehsil", paymentAmount: 899 })
    });
    assert.equal(r.status, 200);
  });

  test("donations and guest donations get the same screenshot/amount checks", async () => {
    const base = { purpose: "donation", screenshotUrl: SCREENSHOT_URL, transactionId: "111111111111", amount: 100 };
    assert.equal((await call("POST", "/api/payments", { as: member, body: { ...base, screenshotUrl: "https://evil.example.com/x.jpg" } })).status, 400);
    assert.equal((await call("POST", "/api/payments", { as: member, body: { ...base, amount: -5 } })).status, 400);
    assert.equal((await call("POST", "/api/payments", { as: member, body: base })).status, 200);

    const guest = { campaignId: "c1", screenshotUrl: "https://evil.example.com/x.jpg", transactionId: "222222222222", amount: 100, guestName: "G", guestPhone: "9000000009", guestEmail: "g@example.test" };
    assert.equal((await call("POST", "/api/payments/guest", { body: guest })).status, 400);
    assert.equal((await call("POST", "/api/payments/guest", { body: { ...guest, screenshotUrl: SCREENSHOT_URL, amount: 0 } })).status, 400);
  });
});

describe("SEC-07 — token expiry and revocation", () => {
  test("tokens expire after 7 days by default", async () => {
    const token = tokenFor(member);
    const { iat, exp } = jwt.decode(token);
    assert.equal(exp - iat, 7 * 24 * 60 * 60);
  });

  test("an expired token is rejected", async () => {
    const { passwordFingerprint } = require(path.join(SRC, "middleware/auth"));
    const expired = jwt.sign(
      { id: member.id, role: "member", pv: passwordFingerprint(member.passwordHash), exp: Math.floor(Date.now() / 1000) - 10 },
      process.env.JWT_SECRET
    );
    assert.equal((await call("GET", "/api/payments/mine", { token: expired })).status, 401);
  });

  test("a token issued before fingerprints existed (no pv) is rejected", async () => {
    const legacy = jwt.sign({ id: member.id, role: "member" }, process.env.JWT_SECRET, { expiresIn: "30d" });
    assert.equal((await call("GET", "/api/payments/mine", { token: legacy })).status, 401);
  });

  test("changing the password revokes older tokens; the returned token works", async () => {
    const oldToken = tokenFor(member);
    assert.equal((await call("GET", "/api/payments/mine", { token: oldToken })).status, 200);

    const r = await call("POST", "/api/auth/change-password", {
      token: oldToken,
      body: { currentPassword: "old-password", newPassword: "new-password-1", confirmPassword: "new-password-1" }
    });
    assert.equal(r.status, 200);
    assert.ok(r.body.token);

    assert.equal((await call("GET", "/api/payments/mine", { token: oldToken })).status, 401);
    assert.equal((await call("GET", "/api/payments/mine", { token: r.body.token })).status, 200);
  });

  test("an admin password reset (hash changed directly, as scripts/reset-password.js does) also revokes tokens", async () => {
    const token = tokenFor(member);
    db.user.rows[0].passwordHash = bcrypt.hashSync("reset-by-admin", 4);
    assert.equal((await call("GET", "/api/payments/mine", { token })).status, 401);
  });

  test("login returns a working fingerprinted token", async () => {
    const r = await call("POST", "/api/auth/login", { body: { identifier: member.email, password: "old-password" } });
    assert.equal(r.status, 200);
    assert.ok(jwt.decode(r.body.token).pv);
    assert.equal((await call("GET", "/api/payments/mine", { token: r.body.token })).status, 200);
  });
});

describe("SEC-11 — guest donations can't be used to mail arbitrary addresses repeatedly", () => {
  const guest = (email, txn) => ({
    campaignId: "c1", screenshotUrl: SCREENSHOT_URL, transactionId: txn, amount: 100,
    guestName: "Guest", guestPhone: "9000000009", guestEmail: email
  });
  const receiptsTo = (email) => sentMail.filter((m) => m.kind === "receipt" && m.to.toLowerCase() === email.toLowerCase()).length;

  test("only one immediate receipt per address per day; donations are still recorded", async () => {
    assert.equal((await call("POST", "/api/payments/guest", { body: guest("victim@example.test", "333333333301") })).status, 200);
    assert.equal((await call("POST", "/api/payments/guest", { body: guest("Victim@Example.test", "333333333302") })).status, 200);
    assert.equal((await call("POST", "/api/payments/guest", { body: guest("victim@example.test", "333333333303") })).status, 200);
    await new Promise((r) => setImmediate(r));
    assert.equal(receiptsTo("victim@example.test"), 1);
    assert.equal(db.payment.rows.length, 3);
  });

  test("a different address still gets its receipt", async () => {
    await call("POST", "/api/payments/guest", { body: guest("one@example.test", "444444444401") });
    await call("POST", "/api/payments/guest", { body: guest("two@example.test", "444444444402") });
    await new Promise((r) => setImmediate(r));
    assert.equal(receiptsTo("one@example.test"), 1);
    assert.equal(receiptsTo("two@example.test"), 1);
  });

  test("after the window, the same address gets a receipt again", async () => {
    db.payment.rows.push({ id: "old", purpose: "campaign", guestEmail: "later@example.test", createdAt: new Date(Date.now() - 2 * DAY) });
    await call("POST", "/api/payments/guest", { body: guest("later@example.test", "555555555501") });
    await new Promise((r) => setImmediate(r));
    assert.equal(receiptsTo("later@example.test"), 1);
  });
});
