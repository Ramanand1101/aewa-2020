// With LEGACY_QR_PAYMENTS unset (production), the old QR + screenshot routes
// refuse new submissions and point to online payment; nothing is recorded.
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { db, start, stop, call, SCREENSHOT_URL } = require("./helpers/app");

let member;
beforeEach(() => {
  for (const m of ["user", "payment", "campaign"]) db[m].rows.length = 0;
  member = { id: "u-m", name: "M", email: "m@example.test", phone: "9000000001", userType: "A", role: "member", status: "active", permissions: [], createdAt: new Date() };
  db.user.rows.push({ ...member });
  db.campaign.rows.push({ id: "c1", title: "C", status: "active", raisedAmount: 0 });
  delete process.env.LEGACY_QR_PAYMENTS;
});
after(() => {
  process.env.LEGACY_QR_PAYMENTS = "true";
});

before(start);
after(stop);

const proof = { screenshotUrl: SCREENSHOT_URL, transactionId: "T2611101234567890123456", amount: 100, ocrVerified: true };

test("QR registration, member payment and guest payment are all refused with 410", async () => {
  const reg = await call("POST", "/api/auth/register", { body: { name: "X", paymentScreenshotUrl: SCREENSHOT_URL, paymentTransactionId: "T1" } });
  const pay = await call("POST", "/api/payments", { as: member, body: { purpose: "donation", ...proof } });
  const guest = await call("POST", "/api/payments/guest", {
    body: { campaignId: "c1", guestName: "G", guestPhone: "9000000002", guestEmail: "g@example.test", ...proof }
  });
  assert.deepEqual([reg.status, pay.status, guest.status], [410, 410, 410]);
  assert.match(pay.body.error, /pay online/);
  assert.equal(db.payment.rows.length, 0);
  assert.equal(db.user.rows.length, 1);
});
