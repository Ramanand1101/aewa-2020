// Regression tests for the post-P0 remediation round (docs/aewa-website-audit.md):
// Kanyadan admin edits, BUG-01, BUG-04, BUG-05, SEC-07, SEC-08, SEC-09,
// SEC-11, SEC-13, SEC-14, SEC-18. All data is synthetic and in-memory.
const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const bcrypt = require("bcryptjs");
const { db, start, stop, call, tokenFor, SRC } = require("./helpers/app");

const DAY = 24 * 60 * 60 * 1000;
const future = () => new Date(Date.now() + 200 * DAY);
const past = () => new Date(Date.now() - 30 * DAY);

let lko, knp, superAdmin, teamAdmin, teamNoPerm, member, otherMember, lapsed;

function user(fields) {
  return {
    name: "Test User",
    email: `${fields.id}@example.test`,
    phone: `9${String(Math.abs(hash(fields.id))).padStart(9, "0").slice(0, 9)}`,
    pan: `ABCDE${String(Math.abs(hash(fields.id))).padStart(4, "0").slice(0, 4)}F`,
    userType: "A",
    state: "Uttar Pradesh",
    role: "member",
    status: "active",
    permissions: [],
    validUntil: future(),
    paymentTransactionIdCandidates: [],
    createdAt: new Date(),
    ...fields
  };
}
function hash(s) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return h;
}

beforeEach(() => {
  for (const m of ["user", "payment", "kanyadan", "district", "bankSms", "paymentConfig", "contactMessage"]) db[m].rows.length = 0;
  lko = { id: "d-lko", name: "Lucknow", state: "Uttar Pradesh", division: "Lucknow" };
  knp = { id: "d-knp", name: "Kanpur Nagar", state: "Uttar Pradesh", division: "Kanpur" };
  db.district.rows.push(lko, knp);
  db.paymentConfig.rows.push({ id: "singleton", joiningFees: { A: 2099 }, vyawasthaFees: { A: 51, B: 51, C: 51, D: 51 } });

  superAdmin = user({ id: "u-super", role: "super_admin", membershipId: "AEWA-A-1000" });
  teamAdmin = user({ id: "u-team", role: "district_team", postingDistrictId: lko.id, permissions: ["members", "users-list", "kanyadan"], membershipId: "AEWA-A-1001" });
  teamNoPerm = user({ id: "u-team2", role: "district_team", postingDistrictId: lko.id, permissions: [], membershipId: "AEWA-A-1002" });
  member = user({ id: "u-mem", postingDistrictId: lko.id, membershipId: "AEWA-A-1003" });
  otherMember = user({ id: "u-mem2", postingDistrictId: knp.id, membershipId: "AEWA-A-1004" });
  lapsed = user({ id: "u-lapsed", status: "pending", validUntil: past(), postingDistrictId: lko.id, membershipId: "AEWA-A-1005" });
  db.user.rows.push(...[superAdmin, teamAdmin, teamNoPerm, member, otherMember, lapsed].map((u) => ({ ...u })));
});

before(start);
after(stop);

const row = (id) => db.user.rows.find((u) => u.id === id);

describe("Kanyadan admin edit — decision fields only, in scope", () => {
  beforeEach(() => {
    db.kanyadan.rows.push(
      { id: "k1", applicantName: "A", membershipId: member.membershipId, daughterName: "D1", district: "Lucknow", status: "applied", amountSanctioned: null, remarks: null, createdAt: new Date() },
      { id: "k2", applicantName: "B", membershipId: otherMember.membershipId, daughterName: "D2", district: "Kanpur Nagar", status: "applied", amountSanctioned: null, remarks: null, createdAt: new Date() }
    );
  });
  const k = (id) => db.kanyadan.rows.find((r) => r.id === id);

  test("authorized admin can update status and sanctioned amount", async () => {
    const r = await call("PATCH", "/api/kanyadan/k1", { as: teamAdmin, body: { status: "approved", amountSanctioned: 51000 } });
    assert.equal(r.status, 200);
    assert.equal(k("k1").status, "approved");
    assert.equal(k("k1").amountSanctioned, 51000);
  });

  for (const body of [{ applicantName: "X" }, { membershipId: "AEWA-A-9999" }, { district: "Kanpur Nagar" }, { daughterName: "Y" }, { createdAt: "2020-01-01" }]) {
    test(`admin cannot rewrite ${Object.keys(body)[0]}`, async () => {
      const r = await call("PATCH", "/api/kanyadan/k1", { as: teamAdmin, body });
      assert.equal(r.status, 403);
      assert.equal(k("k1")[Object.keys(body)[0]], db.kanyadan.rows[0][Object.keys(body)[0]]);
      assert.equal(k("k1").district, "Lucknow");
    });
  }

  test("invalid status or negative amount is rejected", async () => {
    assert.equal((await call("PATCH", "/api/kanyadan/k1", { as: teamAdmin, body: { status: "paid" } })).status, 400);
    assert.equal((await call("PATCH", "/api/kanyadan/k1", { as: teamAdmin, body: { amountSanctioned: -5 } })).status, 400);
  });

  test("out-of-scope application, missing permission, or a member are refused", async () => {
    assert.equal((await call("PATCH", "/api/kanyadan/k2", { as: teamAdmin, body: { status: "approved" } })).status, 403);
    assert.equal((await call("PATCH", "/api/kanyadan/k1", { as: teamNoPerm, body: { status: "approved" } })).status, 403);
    assert.equal((await call("PATCH", "/api/kanyadan/k1", { as: member, body: { status: "approved" } })).status, 403);
    assert.equal(k("k1").status, "applied");
    assert.equal(k("k2").status, "applied");
  });
});

describe("BUG-01 — membership IDs never collide", () => {
  let n = 0;
  const registration = () => {
    n++;
    return {
      name: `New ${n}`, fatherOrHusbandName: "F", pan: `PQRST${String(1000 + n).slice(-4)}Z`, email: `new${n}@example.test`,
      phone: `8${String(100000000 + n)}`, password: "secret12", confirmPassword: "secret12", userType: "A",
      dob: "1990-01-01", gender: "Male", bloodGroup: "O_POS", nomineeName: "N", nomineeRelation: "R", nomineeMobile: "7000000000",
      designation: "TM", headQuarter: "Lucknow", companyName: "C", state: "Uttar Pradesh", address: "A", pincode: "226001",
      referralSource: "friend", termsAccepted: true, paymentScreenshotUrl: "https://storage.example.test/p.jpg",
      paymentTransactionId: `T${Date.now()}${n}`, paymentAmount: 2099
    };
  };

  test("registering after a member was deleted doesn't reuse a taken ID", async () => {
    // Old scheme: count(A) + 1000. Remove a member from the middle so the
    // count drops below the highest number already issued.
    db.user.rows.splice(db.user.rows.findIndex((u) => u.id === teamNoPerm.id), 1);
    const r = await call("POST", "/api/auth/register", { body: registration() });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.user.membershipId, "AEWA-A-1006");
  });

  test("concurrent registrations get distinct IDs", async () => {
    const results = await Promise.all([1, 2, 3, 4].map(() => call("POST", "/api/auth/register", { body: registration() })));
    assert.deepEqual(results.map((r) => r.status), [200, 200, 200, 200]);
    const ids = results.map((r) => r.body.user.membershipId);
    assert.equal(new Set(ids).size, 4);
  });

  test("a lost race on the same ID is retried with the next number", async () => {
    const realCreate = db.user.create;
    let raced = false;
    db.user.create = async (args) => {
      if (!raced) {
        raced = true;
        // Another registration grabs this exact ID first.
        db.user.rows.push(user({ id: "u-racer", membershipId: args.data.membershipId }));
      }
      return realCreate(args);
    };
    try {
      const r = await call("POST", "/api/auth/register", { body: registration() });
      assert.equal(r.status, 200);
      assert.equal(r.body.user.membershipId, "AEWA-A-1007");
    } finally {
      db.user.create = realCreate;
    }
  });

  test("a duplicate email is a 409, not a retry or a 500", async () => {
    const body = { ...registration(), email: member.email };
    const r = await call("POST", "/api/auth/register", { body });
    assert.equal(r.status, 409);
  });

  test("other categories keep their own numbering", async () => {
    const r = await call("POST", "/api/auth/register", { body: { ...registration(), userType: "D", subHeadquarter: "Tehsil" } });
    assert.equal(r.body.user.membershipId, "AEWA-D-1000");
  });
});

describe("BUG-04 — deleting a member never deletes payment records", () => {
  test("member with payments can't be deleted and payments stay", async () => {
    db.payment.rows.push({ id: "p1", userId: member.id, purpose: "registration", amount: 2099, createdAt: new Date() });
    const r = await call("DELETE", `/api/users/${member.id}`, { as: superAdmin });
    assert.equal(r.status, 409);
    assert.ok(row(member.id));
    assert.equal(db.payment.rows.length, 1);
  });

  test("member with no payments can still be deleted by a super admin", async () => {
    const r = await call("DELETE", `/api/users/${otherMember.id}`, { as: superAdmin });
    assert.equal(r.status, 200);
    assert.equal(row(otherMember.id), undefined);
  });

  test("only a super admin can delete", async () => {
    const r = await call("DELETE", `/api/users/${otherMember.id}`, { as: teamAdmin });
    assert.equal(r.status, 403);
  });
});

describe("BUG-05 — bank SMS matches a UTR stored only as an OCR candidate", () => {
  test("registration paid with an app transaction ID is still bank-verified by its UTR", async () => {
    row(member.id).paymentTransactionId = "T2610240654082097256703";
    row(member.id).paymentTransactionIdCandidates = ["T2610240654082097256703", "760957695577"];
    row(member.id).paymentAmount = 2099;
    row(member.id).paymentBankVerified = false;
    const r = await call("POST", "/api/bank-sms/webhook", {
      headers: { "x-webhook-secret": "test-webhook-secret" },
      body: { sender: "AX-SBIUPI", message: "Your a/c XX1234 is credited with Rs 2099.00 by UPI Ref No 760957695577." }
    });
    assert.equal(r.body.matched, true);
    assert.equal(row(member.id).paymentBankVerified, true);
  });

  test("a renewal whose UTR is only a candidate activates the lapsed member", async () => {
    db.payment.rows.push({
      id: "pv", userId: lapsed.id, purpose: "vyawastha", transactionId: "T999", transactionIdCandidates: ["T999", "111122223333"],
      amount: 51, bankVerified: false, createdAt: new Date()
    });
    const r = await call("POST", "/api/bank-sms/webhook", {
      headers: { "x-webhook-secret": "test-webhook-secret" },
      body: { sender: "AX-SBIUPI", message: "Your a/c XX1234 is credited with Rs 51.00 by UPI Ref No 111122223333." }
    });
    assert.equal(r.body.matched, true);
    assert.equal(row(lapsed.id).status, "active");
  });
});

describe("SEC-07 — role comes from the database, not the token", () => {
  test("a demoted admin's old token no longer works as admin", async () => {
    const staleToken = tokenFor({ id: member.id, role: "super_admin" });
    const r = await call("PATCH", `/api/users/${otherMember.id}`, { token: staleToken, body: { status: "suspended" } });
    assert.equal(r.status, 403);
    const del = await call("DELETE", `/api/users/${otherMember.id}`, { token: staleToken });
    assert.equal(del.status, 403);
    assert.equal(row(otherMember.id).status, "active");
  });

  test("a deleted account's token is rejected", async () => {
    const token = tokenFor(member);
    db.user.rows.splice(db.user.rows.findIndex((u) => u.id === member.id), 1);
    const r = await call("GET", "/api/payments/mine", { token });
    assert.equal(r.status, 401);
  });
});

describe("SEC-13 / SEC-14 — member records need the Members or Users List permission", () => {
  beforeEach(() => {
    db.payment.rows.push({ id: "pm", userId: member.id, purpose: "registration", amount: 2099, createdAt: new Date() });
    db.payment.rows.push({ id: "po", userId: otherMember.id, purpose: "registration", amount: 2099, createdAt: new Date() });
  });

  test("payment history: permitted admin in scope can read it", async () => {
    const r = await call("GET", `/api/payments/user/${member.id}`, { as: teamAdmin });
    assert.equal(r.status, 200);
    assert.equal(r.body.payments.length, 1);
  });

  test("payment history: out of scope or without permission is refused", async () => {
    assert.equal((await call("GET", `/api/payments/user/${otherMember.id}`, { as: teamAdmin })).status, 403);
    assert.equal((await call("GET", `/api/payments/user/${member.id}`, { as: teamNoPerm })).status, 403);
    assert.equal((await call("GET", `/api/payments/user/${member.id}`, { as: member })).status, 403);
  });

  test("member list and full profiles: admin without permission is refused, permitted admin is not", async () => {
    assert.equal((await call("GET", "/api/users/admin/all", { as: teamNoPerm })).status, 403);
    assert.equal((await call("GET", `/api/users/${member.id}`, { as: teamNoPerm })).status, 403);
    assert.equal((await call("GET", `/api/users/${member.id}`, { as: teamAdmin })).status, 200);
    assert.equal((await call("GET", `/api/users/${teamNoPerm.id}`, { as: teamNoPerm })).status, 200); // own record
  });
});

describe("SEC-11 — public form input is bounded", () => {
  test("oversized contact message is rejected; a normal one is accepted", async () => {
    const big = await call("POST", "/api/contact", { body: { name: "N", phone: "9000000000", message: "x".repeat(5000) } });
    assert.equal(big.status, 400);
    const ok = await call("POST", "/api/contact", { body: { name: "N", phone: "9000000000", message: "Hello" } });
    assert.equal(ok.status, 200);
    assert.equal(db.contactMessage.rows.length, 1);
  });
});

describe("SEC-08 — CORS origins", () => {
  const { createOriginCheck, PRODUCTION_FRONTEND } = require(path.join(SRC, "config/cors"));

  test("any other Vercel site is refused; the project's production URL is allowed", () => {
    const check = createOriginCheck({ NODE_ENV: "production", CORS_ORIGINS: "https://example.org" });
    assert.equal(check("https://evil-example.vercel.app"), false);
    assert.equal(check(PRODUCTION_FRONTEND), true);
    assert.equal(check("https://example.org"), true);
    assert.equal(check("http://localhost:3000"), false);
    assert.equal(check(undefined), true); // non-browser
  });

  test("previews only when enabled; localhost only outside production", () => {
    const preview = "https://aewa-2020-3v1d-abc123-team.vercel.app";
    assert.equal(createOriginCheck({ NODE_ENV: "production" })(preview), false);
    assert.equal(createOriginCheck({ NODE_ENV: "production", CORS_ALLOW_VERCEL_PREVIEWS: "true" })(preview), true);
    assert.equal(createOriginCheck({ NODE_ENV: "production", CORS_ALLOW_VERCEL_PREVIEWS: "true" })("https://aewa-2020-3v1d.evil.app"), false);
    assert.equal(createOriginCheck({})("http://localhost:3001"), true);
  });
});

describe("SEC-18 — uploads must really be raster images", () => {
  const { sniffImageMime } = require(path.join(SRC, "config/storage"));
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
  const jpeg = Buffer.from("ffd8ffe000104a46494600010100", "hex");
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const html = Buffer.from("<html><body>hi</body></html>");

  test("PNG and JPEG are recognised, SVG/HTML are not", () => {
    assert.equal(sniffImageMime(png), "image/png");
    assert.equal(sniffImageMime(jpeg), "image/jpeg");
    assert.equal(sniffImageMime(svg), null);
    assert.equal(sniffImageMime(html), null);
  });
});

describe("SEC-09 — rate limits key on the real client IP", () => {
  const express = require("express");
  const { createLimiters, trustProxySetting } = require(path.join(SRC, "middleware/rateLimits"));
  let server;
  let base;

  before(async () => {
    const app = express();
    app.set("trust proxy", trustProxySetting());
    app.use(express.json());
    app.post("/api/auth/login", createLimiters().login);
    app.use("/api/auth", require(path.join(SRC, "routes/auth.routes")));
    await new Promise((resolve) => {
      server = app.listen(0, resolve);
    });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => new Promise((resolve) => server.close(resolve)));

  const login = (password, ip) =>
    call("POST", "/api/auth/login", {
      baseUrl: base,
      body: { identifier: member.email, password },
      headers: ip ? { "X-Forwarded-For": ip } : {}
    });

  test("trust proxy never trusts everyone", () => {
    assert.equal(trustProxySetting(undefined), "loopback");
    assert.equal(trustProxySetting("true"), "loopback");
    assert.equal(trustProxySetting("1"), 1);
  });

  test("10 failed logins from one client, then 429; another client and successful logins aren't blocked", async () => {
    row(member.id).passwordHash = bcrypt.hashSync("right-password", 4);
    for (let i = 0; i < 10; i++) assert.equal((await login("wrong", "203.0.113.7")).status, 401);
    assert.equal((await login("wrong", "203.0.113.7")).status, 429);
    assert.equal((await login("right-password", "203.0.113.7")).status, 429);
    // Forwarded by the (loopback) proxy for a different client — own bucket.
    assert.equal((await login("wrong", "198.51.100.9")).status, 401);
    // Successful logins don't use up the budget.
    for (let i = 0; i < 12; i++) assert.equal((await login("right-password", "192.0.2.50")).status, 200);
  });
});
