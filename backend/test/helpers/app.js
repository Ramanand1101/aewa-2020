// Boots the real routers on an ephemeral port with the in-memory Prisma
// stand-in and a no-op mailer swapped in through the require cache — no
// database, no SMTP, nothing leaves the process.
const path = require("path");
const jwt = require("jsonwebtoken");
const { createFakePrisma } = require("./fakePrisma");

process.env.JWT_SECRET = "test-only-secret";
process.env.BANK_SMS_WEBHOOK_SECRET = "test-webhook-secret";

const SRC = path.join(__dirname, "..", "..", "src");
const db = createFakePrisma();

function stub(relPath, exports) {
  const file = require.resolve(path.join(SRC, relPath));
  require.cache[file] = { id: file, filename: file, loaded: true, exports };
}

stub("prisma.js", db);
const noop = async () => {};
stub("lib/mailer.js", {
  sendReceiptEmail: noop,
  sendAdminAlertEmail: noop,
  sendWelcomeEmail: noop,
  sendPaymentVerifiedEmail: noop,
  sendStatusUpdateEmail: noop
});

const express = require("express");
const app = express();
app.use(express.json());
app.use("/api/auth", require(path.join(SRC, "routes/auth.routes")));
app.use("/api/users", require(path.join(SRC, "routes/users.routes")));
app.use("/api/contact", require(path.join(SRC, "routes/contact.routes")));
app.use("/api/payments", require(path.join(SRC, "routes/payments.routes")));
app.use("/api/kanyadan", require(path.join(SRC, "routes/kanyadan.routes")));
app.use("/api/bank-sms", require(path.join(SRC, "routes/bankSms.routes")));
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

function tokenFor(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "1h" });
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

module.exports = { db, start, stop, call, tokenFor, SRC };
