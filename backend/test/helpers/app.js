// Boots the real routers on an ephemeral port with the in-memory Prisma
// stand-in and a no-op mailer swapped in through the require cache — no
// database, no SMTP, nothing leaves the process.
const path = require("path");
const { createFakePrisma } = require("./fakePrisma");

process.env.JWT_SECRET = "test-only-secret";
process.env.BANK_SMS_WEBHOOK_SECRET = "test-webhook-secret";
// The Kanyadan tests exercise an open scheme; the closed case is tested by
// switching this off inside its own test.
process.env.KANYADAN_OPEN = "true";
// The old QR + screenshot flows are closed in production; their tests
// switch them back on (legacyQrClosed.test.js checks the closed state).
process.env.LEGACY_QR_PAYMENTS = "true";
// Only the URL — without a service key no Supabase client is created, but
// uploaded-screenshot URLs can be validated against this project's format.
process.env.SUPABASE_URL = "https://test-project.supabase.co";
const SCREENSHOT_URL = "https://test-project.supabase.co/storage/v1/object/public/aewa/payment-screenshots/1700000000000-0123456789ab.jpg";

const SRC = path.join(__dirname, "..", "..", "src");
const db = createFakePrisma();

function stub(relPath, exports) {
  const file = require.resolve(path.join(SRC, relPath));
  require.cache[file] = { id: file, filename: file, loaded: true, exports };
}

stub("prisma.js", db);
// Every "sent" email is just recorded here for assertions.
const sentMail = [];
const record = (kind) => async (args) => {
  sentMail.push({ kind, ...args });
};
stub("lib/mailer.js", {
  sendReceiptEmail: record("receipt"),
  sendAdminAlertEmail: record("adminAlert"),
  sendWelcomeEmail: record("welcome"),
  sendPaymentVerifiedEmail: record("paymentVerified"),
  sendStatusUpdateEmail: record("statusUpdate"),
  sendNewRegistrationAdminEmail: record("newRegistrationAdmin"),
  sendRegistrationRejectedEmail: record("registrationRejected"),
  sendPasswordResetEmail: record("passwordReset"),
  REGISTRATION_PENDING_NOTE: "<pending-note>"
});

const express = require("express");
const app = express();
// Same order as server.js: the webhook's raw bytes before the JSON parser.
app.post("/api/pg/webhook", require(path.join(SRC, "routes/gateway.routes")).webhookBody);
app.use(express.json());
app.use("/api/auth", require(path.join(SRC, "routes/auth.routes")));
app.use("/api/users", require(path.join(SRC, "routes/users.routes")));
app.use("/api/contact", require(path.join(SRC, "routes/contact.routes")));
app.use("/api/sahyog", require(path.join(SRC, "routes/sahyog.routes")));
app.use("/api/sahyog-registers", require(path.join(SRC, "routes/registers.routes")));
app.use("/api/payments", require(path.join(SRC, "routes/payments.routes")));
app.use("/api/kanyadan", require(path.join(SRC, "routes/kanyadan.routes")));
app.use("/api/bank-sms", require(path.join(SRC, "routes/bankSms.routes")));
app.use("/api/registration-review", require(path.join(SRC, "routes/registrationReview.routes")));
app.use("/api/pg", require(path.join(SRC, "routes/gateway.routes")));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => res.status(500).json({ error: err.message }));

let server;
let base;

async function start() {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
}

async function stop() {
  await new Promise((resolve) => server.close(resolve));
}

// Signed exactly like a real login (incl. the password fingerprint). Pass a
// `role` different from the stored one to simulate a stale token.
function tokenFor(user) {
  const { signToken } = require(path.join(SRC, "middleware/auth"));
  const stored = db.user.rows.find((u) => u.id === user.id);
  // Older code (before SEC-07's fingerprinted tokens) has no signToken —
  // fall back so the suite can still be run against it to show what fails.
  if (!signToken) return require("jsonwebtoken").sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "1h" });
  return signToken({ ...user, passwordHash: stored ? stored.passwordHash : user.passwordHash });
}

async function call(method, url, { as, token, body, headers = {}, baseUrl = base } = {}) {
  const res = await fetch(baseUrl + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(as || token ? { Authorization: `Bearer ${token || tokenFor(as)}` } : {}),
      ...headers
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

const baseUrl = () => base;

module.exports = { db, start, stop, call, tokenFor, SRC, SCREENSHOT_URL, sentMail, baseUrl };
