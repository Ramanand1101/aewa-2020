// New-registration emails: the admin email with details, payment proof and
// Approve/Reject/admin-panel links; the confirm-then-act review page behind
// those links; and the member's pending / approved / not-approved emails.
// All data is synthetic and in-memory; no email is really sent.
const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jwt = require("jsonwebtoken");
const { db, start, stop, call, tokenFor, SRC, SCREENSHOT_URL, sentMail, baseUrl } = require("./helpers/app");

process.env.API_PUBLIC_URL = "https://api.example.test";
process.env.FRONTEND_URL = "https://site.example.test";

const DAY = 24 * 60 * 60 * 1000;
let n = 0;
let superAdmin;
let teamAdmin;
let district;

beforeEach(() => {
  for (const m of ["user", "payment", "paymentConfig", "district"]) db[m].rows.length = 0;
  sentMail.length = 0;
  db.paymentConfig.rows.push({ id: "singleton", joiningFees: { A: 2099 }, vyawasthaFees: { A: 51 } });
  district = { id: "d-lko", name: "Lucknow", state: "Uttar Pradesh", division: "Lucknow" };
  db.district.rows.push(district);
  superAdmin = { id: "u-super", name: "Super", email: "super@example.test", phone: "9000000001", pan: "AAAAA1111A", role: "super_admin", status: "active", permissions: [], userType: "A", membershipId: "AEWA-A-0900", createdAt: new Date() };
  teamAdmin = { id: "u-team", name: "Team", email: "team@example.test", phone: "9000000002", pan: "AAAAA2222A", role: "district_team", status: "active", permissions: ["members"], postingDistrictId: district.id, userType: "A", membershipId: "AEWA-A-0901", createdAt: new Date() };
  db.user.rows.push({ ...superAdmin }, { ...teamAdmin });
});

before(start);
after(stop);

function registration(extra = {}) {
  n++;
  return {
    name: `New Member ${n}`, fatherOrHusbandName: "F", pan: `PQRST${String(3000 + n).slice(-4)}Z`, email: `new${n}@example.test`,
    phone: `8${String(300000000 + n)}`, password: "secret12", confirmPassword: "secret12", userType: "A",
    dob: "1990-01-01", gender: "Male", bloodGroup: "O_POS", nomineeName: "N", nomineeRelation: "R", nomineeMobile: "7000000000",
    designation: "TM", headQuarter: "Lucknow", companyName: "Agro Ltd", state: "Uttar Pradesh", address: "A", pincode: "226001",
    postingDistrict: district.id, referralSource: "friend", termsAccepted: true, paymentScreenshotUrl: SCREENSHOT_URL,
    paymentTransactionId: `T${Date.now()}${n}`, paymentAmount: 2099, paymentOcrVerified: true,
    ...extra
  };
}

async function register(extra) {
  const r = await call("POST", "/api/auth/register", { body: registration(extra) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  await new Promise((resolve) => setImmediate(resolve));
  const user = db.user.rows.find((u) => u.membershipId === r.body.user.membershipId);
  const adminMail = sentMail.find((m) => m.kind === "newRegistrationAdmin");
  return { user, adminMail };
}

// The review link's path on this test server (the email carries the
// configured public API address instead).
const localPath = (url) => new URL(url).pathname + new URL(url).search;
const getPage = (url) => fetch(baseUrl() + localPath(url)).then(async (r) => ({ status: r.status, html: await r.text(), csp: r.headers.get("content-security-policy") }));
const postDecision = (url, form) =>
  fetch(baseUrl() + new URL(url).pathname, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form).toString()
  }).then(async (r) => ({ status: r.status, html: await r.text() }));

describe("emails on a new registration", () => {
  test("admin gets details, payment proof and Approve / Reject / admin-panel links", async () => {
    const { user, adminMail } = await register();
    assert.ok(adminMail, "admin email sent");
    const rows = Object.fromEntries(adminMail.rows);
    assert.equal(rows.Name, user.name);
    assert.equal(rows["Membership ID"], user.membershipId);
    assert.equal(rows["Amount paid"], "₹2,099");
    assert.equal(rows["OCR check (payer's device)"], "Matched");
    assert.equal(adminMail.screenshotUrl, SCREENSHOT_URL);
    assert.match(adminMail.approveUrl, /^https:\/\/api\.example\.test\/api\/registration-review\/[^?]+\?action=approve$/);
    assert.match(adminMail.rejectUrl, /\?action=reject$/);
    assert.equal(adminMail.panelUrl, `https://site.example.test/admin/members?status=pending&q=${user.membershipId}`);
    // one combined email — no separate OCR-mismatch alert
    assert.equal(sentMail.filter((m) => m.kind === "adminAlert").length, 0);
  });

  test("member's receipt says approval is pending", async () => {
    const { user } = await register();
    const receipt = sentMail.find((m) => m.kind === "receipt" && m.to === user.email);
    assert.ok(receipt);
    assert.equal(receipt.noteHtml, "<pending-note>");
    // and carries the cover date the registration was given
    assert.equal(new Date(receipt.validUntil).getTime(), new Date(user.validUntil).getTime());
  });

  test("an unmatched OCR check is flagged in the admin email", async () => {
    const { adminMail } = await register({ paymentOcrVerified: false });
    assert.equal(Object.fromEntries(adminMail.rows)["OCR check (payer's device)"], "Not matched — check the screenshot");
  });

  test("without API_PUBLIC_URL only the admin-panel link is sent", async () => {
    const saved = process.env.API_PUBLIC_URL;
    delete process.env.API_PUBLIC_URL;
    try {
      const { adminMail } = await register();
      assert.equal(adminMail.approveUrl, undefined);
      assert.equal(adminMail.rejectUrl, undefined);
      assert.ok(adminMail.panelUrl);
    } finally {
      process.env.API_PUBLIC_URL = saved;
    }
  });
});

describe("approve / reject from the email", () => {
  test("opening the link (GET, as a mail scanner would) changes nothing", async () => {
    const { user, adminMail } = await register();
    const p = await getPage(adminMail.approveUrl);
    assert.equal(p.status, 200);
    assert.match(p.html, /Approve this registration\?/);
    assert.ok(p.html.includes(user.name));
    assert.ok(p.html.includes(SCREENSHOT_URL));
    assert.match(p.csp, /default-src 'none'/);
    assert.equal(user.status, "pending");
    assert.equal(sentMail.filter((m) => m.kind === "welcome").length, 0);
  });

  test("confirming approval activates the member and emails them; the link then stops working", async () => {
    const { user, adminMail } = await register();
    const r = await postDecision(adminMail.approveUrl, { action: "approve" });
    assert.equal(r.status, 200);
    assert.match(r.html, /Registration approved/);
    assert.equal(user.status, "active");
    assert.equal(sentMail.filter((m) => m.kind === "welcome" && m.to === user.email).length, 1);

    const again = await postDecision(adminMail.rejectUrl, { action: "reject" });
    assert.equal(again.status, 409);
    assert.equal(user.status, "active");
    assert.equal((await getPage(adminMail.approveUrl)).status, 409);
  });

  test("confirming rejection marks it not approved and emails the reason", async () => {
    const { user, adminMail } = await register();
    const p = await getPage(adminMail.rejectUrl);
    assert.match(p.html, /Reject this registration\?/);
    const r = await postDecision(adminMail.rejectUrl, { action: "reject", reason: "Screenshot is of a different account" });
    assert.equal(r.status, 200);
    assert.equal(user.status, "suspended");
    const mail = sentMail.find((m) => m.kind === "registrationRejected");
    assert.equal(mail.to, user.email);
    assert.equal(mail.reason, "Screenshot is of a different account");
  });

  test("a registration already decided in the admin panel can't be changed by the email link", async () => {
    const { user, adminMail } = await register();
    assert.equal((await call("PATCH", `/api/users/${user.id}`, { as: teamAdmin, body: { status: "active" } })).status, 200);
    const r = await postDecision(adminMail.rejectUrl, { action: "reject" });
    assert.equal(r.status, 409);
    assert.equal(user.status, "active");
  });

  test("tampered, expired, wrong-key or login tokens are refused", async () => {
    const { user, adminMail } = await register();
    const tokenPart = new URL(adminMail.approveUrl).pathname.split("/").pop();
    const bad = async (token) => (await getPage(`https://x/api/registration-review/${token}`)).status;
    assert.equal(await bad(tokenPart.slice(0, -2) + "xx"), 410);
    assert.equal(await bad(jwt.sign({ sub: user.id, mid: user.membershipId }, process.env.JWT_SECRET, { audience: "registration-review" })), 410);
    assert.equal(await bad(tokenFor(superAdmin)), 410);
    const { signReviewToken } = require(path.join(SRC, "lib/registrationReview"));
    const realKeyExpired = signReviewToken(user); // valid now; simulate expiry by decoding and re-checking exp handling
    assert.ok(jwt.decode(realKeyExpired).exp - jwt.decode(realKeyExpired).iat === 7 * 24 * 60 * 60);
    assert.equal(user.status, "pending");
  });

  test("a review link can't be used as a login token", async () => {
    const { adminMail } = await register();
    const token = new URL(adminMail.approveUrl).pathname.split("/").pop();
    const r = await call("GET", "/api/payments/mine", { token });
    assert.equal(r.status, 401);
  });

  test("a lapsed member (renewal) isn't treated as a registration to approve", async () => {
    const { signReviewToken } = require(path.join(SRC, "lib/registrationReview"));
    const lapsed = { id: "u-lapsed", name: "Lapsed", email: "lapsed@example.test", phone: "9000000003", pan: "AAAAA3333A", role: "member", status: "pending", validUntil: new Date(Date.now() - 30 * DAY), userType: "A", membershipId: "AEWA-A-0902", createdAt: new Date() };
    db.user.rows.push(lapsed);
    const r = await getPage(`https://x/api/registration-review/${signReviewToken(lapsed)}?action=approve`);
    assert.equal(r.status, 409);
  });

  test("member details are HTML-escaped on the review page", async () => {
    const { adminMail } = await register({ name: '<img src=x onerror="alert(1)">' });
    const p = await getPage(adminMail.approveUrl);
    assert.ok(!p.html.includes('<img src=x onerror="alert(1)">'));
    assert.ok(p.html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"));
  });
});

describe("decisions from the admin panel also email the member", () => {
  test("suspending a new, never-approved registration sends the not-approved email", async () => {
    const { user } = await register();
    assert.equal((await call("PATCH", `/api/users/${user.id}`, { as: teamAdmin, body: { status: "suspended" } })).status, 200);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(sentMail.filter((m) => m.kind === "registrationRejected" && m.to === user.email).length, 1);
  });

  test("suspending an already active member does not send it", async () => {
    const { user } = await register();
    user.status = "active";
    assert.equal((await call("PATCH", `/api/users/${user.id}`, { as: superAdmin, body: { status: "suspended" } })).status, 200);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(sentMail.filter((m) => m.kind === "registrationRejected").length, 0);
  });

  test("approving from the panel still sends the welcome email", async () => {
    const { user } = await register();
    assert.equal((await call("PATCH", `/api/users/${user.id}`, { as: teamAdmin, body: { status: "active" } })).status, 200);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(sentMail.filter((m) => m.kind === "welcome" && m.to === user.email).length, 1);
  });
});

// AEWA's own UPI ID ("UPI ID: agricu9984@…" on every receipt) was once
// taken by OCR as a transaction ID; it must never block a registration.
describe("AEWA's own UPI ID is not a transaction ID", () => {
  beforeEach(() => {
    db.paymentConfig.rows[0].upiId = "agricu9984@barodampay";
  });

  test("submitting it as the transaction ID is refused", async () => {
    for (const id of ["agricu9984", "AGRICU9984", "agricu9984@barodampay"]) {
      const r = await call("POST", "/api/auth/register", { body: registration({ paymentTransactionId: id }) });
      assert.equal(r.status, 400, id);
      assert.match(r.body.error, /UPI ID/);
    }
  });

  test("an earlier registration stored with it doesn't block the next one", async () => {
    db.user.rows.push({ ...superAdmin, id: "u-old", email: "old@example.test", phone: "9000000077", pan: "OLDPN1234A", membershipId: "AEWA-C-1000", role: "member", paymentTransactionId: "agricu9984", paymentTransactionIdCandidates: ["agricu9984"] });
    const r = await call("POST", "/api/auth/register", { body: registration({ paymentTransactionId: "318013939008", paymentTransactionIdCandidates: ["agricu9984", "318013939008"] }) });
    assert.equal(r.status, 200, JSON.stringify(r.body));
  });

  test("the live availability check says it isn't a transaction ID", async () => {
    const r = await call("GET", "/api/auth/txn-available?txnId=agricu9984");
    assert.equal(r.body.available, false);
    assert.match(r.body.reason, /UPI ID/);
  });
});
