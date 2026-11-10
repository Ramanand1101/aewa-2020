// Regression tests for the P0 audit findings SEC-01..SEC-04
// (docs/aewa-website-audit.md). All data is synthetic and in-memory.
const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");
const { db, start, stop, call, SCREENSHOT_URL } = require("./helpers/app");

const DAY = 24 * 60 * 60 * 1000;
const future = () => new Date(Date.now() + 200 * DAY);
const past = () => new Date(Date.now() - 30 * DAY);

let lko, knp, superAdmin, teamAdmin, teamAdminNoPerm, member, otherMember, lapsed, newSignup;

function user(fields) {
  return {
    name: "Test User",
    email: `${fields.id}@example.test`,
    phone: "9000000000",
    userType: "A",
    state: "Uttar Pradesh",
    role: "member",
    status: "active",
    permissions: [],
    validUntil: future(),
    createdAt: new Date(),
    ...fields
  };
}

beforeEach(() => {
  for (const m of ["user", "payment", "kanyadan", "district", "bankSms", "paymentConfig"]) db[m].rows.length = 0;

  lko = { id: "d-lko", name: "Lucknow", state: "Uttar Pradesh", division: "Lucknow" };
  knp = { id: "d-knp", name: "Kanpur Nagar", state: "Uttar Pradesh", division: "Kanpur" };
  db.district.rows.push(lko, knp);
  db.paymentConfig.rows.push({ id: "singleton", joiningFees: { A: 2099 }, vyawasthaFees: { A: 51, B: 51, C: 51, D: 51 } });

  superAdmin = user({ id: "u-super", role: "super_admin", membershipId: "AEWA-A-1000" });
  teamAdmin = user({ id: "u-team", role: "district_team", postingDistrictId: lko.id, permissions: ["members", "kanyadan"], membershipId: "AEWA-A-1001" });
  teamAdminNoPerm = user({ id: "u-team2", role: "district_team", postingDistrictId: lko.id, permissions: [], membershipId: "AEWA-A-1002" });
  member = user({ id: "u-mem", name: "Member One", postingDistrictId: lko.id, membershipId: "AEWA-A-1003" });
  otherMember = user({ id: "u-mem2", name: "Member Two", postingDistrictId: knp.id, membershipId: "AEWA-A-1004" });
  lapsed = user({ id: "u-lapsed", status: "pending", validUntil: past(), postingDistrictId: lko.id, membershipId: "AEWA-A-1005" });
  newSignup = user({ id: "u-new", status: "pending", validUntil: future(), postingDistrictId: lko.id, membershipId: "AEWA-A-1006" });
  db.user.rows.push(...[superAdmin, teamAdmin, teamAdminNoPerm, member, otherMember, lapsed, newSignup].map((u) => ({ ...u })));
});

const row = (id) => db.user.rows.find((u) => u.id === id);

before(start);
after(stop);

describe("SEC-01 — team admins can't escalate or move their own jurisdiction", () => {
  test("team admin cannot grant themselves permissions", async () => {
    const r = await call("PATCH", `/api/users/${teamAdmin.id}`, {
      as: teamAdmin,
      body: { permissions: ["members", "users-list", "sahyog", "payments", "gallery", "locations"] }
    });
    assert.equal(r.status, 403);
    assert.deepEqual(row(teamAdmin.id).permissions, ["members", "kanyadan"]);
  });

  test("team admin cannot change their own state or posting district", async () => {
    const r1 = await call("PATCH", `/api/users/${teamAdmin.id}`, { as: teamAdmin, body: { state: "Bihar" } });
    const r2 = await call("PATCH", `/api/users/${teamAdmin.id}`, { as: teamAdmin, body: { postingDistrict: knp.id } });
    assert.equal(r1.status, 403);
    assert.equal(r2.status, 403);
    assert.equal(row(teamAdmin.id).state, "Uttar Pradesh");
    assert.equal(row(teamAdmin.id).postingDistrictId, lko.id);
  });

  test("team admin cannot change their own role, status or validity", async () => {
    // (sending a field's current value back unchanged is a no-op, so each of
    // these is a real change)
    for (const body of [{ role: "super_admin" }, { status: "suspended" }, { validUntil: "2099-11-30" }]) {
      const r = await call("PATCH", `/api/users/${teamAdmin.id}`, { as: teamAdmin, body });
      assert.equal(r.status, 403, JSON.stringify(body));
    }
    assert.equal(row(teamAdmin.id).role, "district_team");
  });

  test("team admin can still edit their own profile (unchanged location echoed back)", async () => {
    const r = await call("PATCH", `/api/users/${teamAdmin.id}`, {
      as: teamAdmin,
      body: { address: "New address", state: "Uttar Pradesh", postingDistrict: lko.id }
    });
    assert.equal(r.status, 200);
    assert.equal(row(teamAdmin.id).address, "New address");
  });

  test("team admin without the members permission cannot approve a member", async () => {
    const r = await call("PATCH", `/api/users/${newSignup.id}`, { as: teamAdminNoPerm, body: { status: "active" } });
    assert.equal(r.status, 403);
    assert.equal(row(newSignup.id).status, "pending");
  });

  test("team admin with permission approves a member in scope, but nothing beyond status", async () => {
    const ok = await call("PATCH", `/api/users/${newSignup.id}`, { as: teamAdmin, body: { status: "active" } });
    assert.equal(ok.status, 200);
    assert.equal(row(newSignup.id).status, "active");

    const bad = await call("PATCH", `/api/users/${member.id}`, { as: teamAdmin, body: { membershipId: "AEWA-A-9999" } });
    assert.equal(bad.status, 403);
  });

  test("team admin cannot act on members outside their district or on admin accounts", async () => {
    const outside = await call("PATCH", `/api/users/${otherMember.id}`, { as: teamAdmin, body: { status: "suspended" } });
    assert.equal(outside.status, 403);
    const onAdmin = await call("PATCH", `/api/users/${teamAdminNoPerm.id}`, { as: teamAdmin, body: { status: "suspended" } });
    assert.equal(onAdmin.status, 403);
    assert.equal(row(otherMember.id).status, "active");
  });

  test("super admin keeps role/division management; permissions stay on their own endpoint", async () => {
    const r = await call("PATCH", `/api/users/${member.id}`, { as: superAdmin, body: { role: "division_team", division: "Lucknow" } });
    assert.equal(r.status, 200);
    assert.equal(row(member.id).role, "division_team");
    const perms = await call("PATCH", `/api/users/${member.id}`, { as: superAdmin, body: { permissions: ["payments"] } });
    assert.equal(perms.status, 403);
  });
});

describe("SEC-02 — members can only edit their personal/contact fields", () => {
  for (const [field, value] of [
    ["validUntil", "2099-11-30T00:00:00.000Z"],
    ["membershipId", "AEWA-A-0001"],
    ["status", "suspended"],
    ["permissions", ["members"]],
    ["role", "super_admin"],
    ["paymentTransactionIdCandidates", []],
    ["lastContributionAt", "2026-01-01"],
    ["userType", "D"]
  ]) {
    test(`member cannot change ${field}`, async () => {
      const before = structuredClone(row(member.id));
      const r = await call("PATCH", `/api/users/${member.id}`, { as: member, body: { [field]: value } });
      assert.equal(r.status, 403);
      assert.deepEqual(row(member.id)[field], before[field]);
    });
  }

  test("member can update allowed profile fields", async () => {
    const r = await call("PATCH", `/api/users/${member.id}`, {
      as: member,
      body: { phone: "9111111111", address: "12 New Street", nomineeName: "Nominee", postingDistrict: knp.id, state: "Uttar Pradesh" }
    });
    assert.equal(r.status, 200);
    assert.equal(row(member.id).phone, "9111111111");
    assert.equal(row(member.id).address, "12 New Street");
    assert.equal(row(member.id).postingDistrictId, knp.id);
  });

  test("member cannot edit another member", async () => {
    const r = await call("PATCH", `/api/users/${otherMember.id}`, { as: member, body: { address: "x" } });
    assert.equal(r.status, 403);
  });
});

describe("SEC-03 — a renewal submission never activates by itself", () => {
  const renewal = (extra = {}) => ({
    purpose: "vyawastha",
    screenshotUrl: SCREENSHOT_URL,
    transactionId: "123456789012",
    amount: 51,
    ocrVerified: true,
    ...extra
  });

  test("unapproved signup cannot activate via a fabricated renewal payment", async () => {
    const r = await call("POST", "/api/payments", { as: newSignup, body: renewal() });
    assert.equal(r.status, 403);
    assert.equal(row(newSignup.id).status, "pending");
    assert.equal(db.payment.rows.length, 0);
  });

  test("suspended member cannot submit a renewal", async () => {
    row(member.id).status = "suspended";
    const r = await call("POST", "/api/payments", { as: { ...member, status: "suspended" }, body: renewal() });
    assert.equal(r.status, 403);
  });

  test("underpaid renewal is rejected and nothing changes", async () => {
    const r = await call("POST", "/api/payments", { as: lapsed, body: renewal({ amount: 10 }) });
    assert.equal(r.status, 400);
    assert.equal(db.payment.rows.length, 0);
    assert.equal(row(lapsed.id).status, "pending");
  });

  test("full-fee renewal with a client 'OCR verified' flag stays pending until verified", async () => {
    const r = await call("POST", "/api/payments", { as: lapsed, body: renewal({ paidOn: "2026-12-05" }) });
    assert.equal(r.status, 200);
    assert.equal(r.body.payment.bankVerified, false);
    assert.equal(row(lapsed.id).status, "pending");
    assert.ok(row(lapsed.id).validUntil < new Date());
    assert.equal(row(lapsed.id).lastContributionAt, undefined);
  });

  test("a second renewal while one is awaiting verification is refused", async () => {
    await call("POST", "/api/payments", { as: lapsed, body: renewal() });
    const again = await call("POST", "/api/payments", { as: lapsed, body: renewal({ transactionId: "999999999999" }) });
    assert.equal(again.status, 409);
    assert.equal(db.payment.rows.length, 1);
  });

  const sms = (utr, amount) => ({
    sender: "AX-SBIUPI",
    message: `Your a/c XX1234 is credited with Rs ${amount}.00 on 05-12-26 by UPI Ref No ${utr}.`
  });
  const webhook = (body) => call("POST", "/api/bank-sms/webhook", { body, headers: { "x-webhook-secret": "test-webhook-secret" } });

  test("a bank-verified renewal activates the member (trusted path)", async () => {
    await call("POST", "/api/payments", { as: lapsed, body: renewal() });
    const r = await webhook(sms("123456789012", 51));
    assert.equal(r.status, 200);
    assert.equal(r.body.matched, true);
    assert.equal(db.payment.rows[0].bankVerified, true);
    assert.equal(row(lapsed.id).status, "active");
    assert.ok(row(lapsed.id).validUntil > new Date());
  });

  test("a bank-verified payment below the fee does not activate", async () => {
    db.payment.rows.push({ id: "p-low", userId: lapsed.id, purpose: "vyawastha", transactionId: "555555555555", amount: 20, bankVerified: false, transactionIdCandidates: [], createdAt: new Date() });
    const r = await webhook(sms("555555555555", 20));
    assert.equal(r.body.matched, true);
    assert.equal(row(lapsed.id).status, "pending");
  });

  test("webhook without the shared secret is rejected", async () => {
    const r = await call("POST", "/api/bank-sms/webhook", { body: sms("123456789012", 51) });
    assert.equal(r.status, 401);
  });

  test("admin approval of a lapsed member starts a new cover cycle", async () => {
    const r = await call("PATCH", `/api/users/${lapsed.id}`, { as: teamAdmin, body: { status: "active" } });
    assert.equal(r.status, 200);
    assert.equal(row(lapsed.id).status, "active");
    assert.ok(row(lapsed.id).validUntil > new Date());
  });

  test("donations are unaffected and never change status", async () => {
    const r = await call("POST", "/api/payments", { as: newSignup, body: renewal({ purpose: "donation", amount: 5 }) });
    assert.equal(r.status, 200);
    assert.equal(row(newSignup.id).status, "pending");
  });
});

describe("SEC-04 — Kanyadan applications are private", () => {
  beforeEach(() => {
    db.kanyadan.rows.push(
      { id: "k1", applicantName: "Member One", membershipId: member.membershipId, daughterName: "D1", district: "Lucknow", status: "applied", createdAt: new Date() },
      { id: "k2", applicantName: "Member Two", membershipId: otherMember.membershipId, daughterName: "D2", district: "Kanpur Nagar", status: "applied", createdAt: new Date() }
    );
  });

  test("anonymous listing is rejected", async () => {
    const r = await call("GET", "/api/kanyadan");
    assert.equal(r.status, 401);
  });

  test("a member only ever sees their own applications, whatever the query says", async () => {
    const r = await call("GET", `/api/kanyadan?membershipId=${otherMember.membershipId}`, { as: member });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.entries.map((e) => e.id), ["k1"]);
  });

  test("admins keep scoped access; a team admin without the permission does not", async () => {
    const scoped = await call("GET", "/api/kanyadan", { as: teamAdmin });
    assert.deepEqual(scoped.body.entries.map((e) => e.id), ["k1"]);
    const all = await call("GET", "/api/kanyadan", { as: superAdmin });
    assert.equal(all.body.entries.length, 2);
    const denied = await call("GET", "/api/kanyadan", { as: teamAdminNoPerm });
    assert.equal(denied.status, 403);
    const own = await call("GET", "/api/kanyadan?mine=1", { as: teamAdminNoPerm });
    assert.equal(own.status, 200);
    assert.equal(own.body.entries.length, 0);
  });

  test("applicant cannot set status, sanctioned amount or remarks", async () => {
    for (const extra of [{ status: "approved" }, { amountSanctioned: 51000 }, { remarks: "ok" }]) {
      const r = await call("POST", "/api/kanyadan", { as: member, body: { daughterName: "D3", district: "Lucknow", ...extra } });
      assert.equal(r.status, 403, JSON.stringify(extra));
    }
    assert.equal(db.kanyadan.rows.length, 2);
  });

  test("applicant cannot apply under someone else's membership ID", async () => {
    const r = await call("POST", "/api/kanyadan", {
      as: member,
      body: { daughterName: "D3", district: "Lucknow", membershipId: otherMember.membershipId }
    });
    assert.equal(r.status, 403);
  });

  test("while the scheme is closed, new applications are refused", async () => {
    process.env.KANYADAN_OPEN = "false";
    try {
      const r = await call("POST", "/api/kanyadan", { as: member, body: { daughterName: "D3", district: "Lucknow" } });
      assert.equal(r.status, 403);
      assert.equal(db.kanyadan.rows.length, 2);
    } finally {
      process.env.KANYADAN_OPEN = "true";
    }
  });

  test("a normal application takes identity from the account and starts as applied", async () => {
    const r = await call("POST", "/api/kanyadan", { as: member, body: { daughterName: "D3", district: "Lucknow", marriageDate: "2027-02-14" } });
    assert.equal(r.status, 201);
    assert.equal(r.body.entry.membershipId, member.membershipId);
    assert.equal(r.body.entry.applicantName, member.name);
    assert.equal(r.body.entry.status, "applied");
    assert.equal(r.body.entry.amountSanctioned, null);
  });
});

describe("an admin can't lock themselves out", () => {
  test("super admin can't suspend, demote or delete their own account", async () => {
    const suspend = await call("PATCH", `/api/users/${superAdmin.id}`, { as: superAdmin, body: { status: "suspended" } });
    const demote = await call("PATCH", `/api/users/${superAdmin.id}`, { as: superAdmin, body: { role: "member" } });
    const del = await call("DELETE", `/api/users/${superAdmin.id}`, { as: superAdmin });
    assert.deepEqual([suspend.status, demote.status, del.status], [403, 403, 403]);
    assert.equal(row(superAdmin.id).status, "active");
    assert.equal(row(superAdmin.id).role, "super_admin");
  });

  test("super admin can still edit their own profile, and suspend others", async () => {
    const own = await call("PATCH", `/api/users/${superAdmin.id}`, { as: superAdmin, body: { phone: "9984365007", status: "active" } });
    assert.equal(own.status, 200);
    assert.equal(row(superAdmin.id).phone, "9984365007");
    const other = await call("PATCH", `/api/users/${member.id}`, { as: superAdmin, body: { status: "suspended" } });
    assert.equal(other.status, 200);
    assert.equal(row(member.id).status, "suspended");
  });
});
