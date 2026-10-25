// Boots the real server.js (DB connection, dotenv and Prisma stubbed — the
// real .env is never read) to check the CORS and rate-limit wiring
// end-to-end, not just the modules on their own.
const { test, before, after, describe } = require("node:test");
const http = require("http");
const assert = require("node:assert/strict");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const PORT = 40000 + Math.floor(Math.random() * 20000);

// Installs the in-memory Prisma + no-op mailer stubs (its own app isn't started).
require("./helpers/app");

function stub(file, exports) {
  const resolved = require.resolve(file);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
}
stub("dotenv", { config: () => ({}) });
stub(path.join(ROOT, "src/config/db.js"), async () => {});

process.env.PORT = String(PORT);
process.env.NODE_ENV = "production";
process.env.CORS_ORIGINS = "https://frontend.example.org";

const base = `http://127.0.0.1:${PORT}`;

// server.js doesn't export its server, so note it when it starts listening
// to be able to shut it down after the tests.
const servers = [];
const listen = http.Server.prototype.listen;
http.Server.prototype.listen = function (...args) {
  servers.push(this);
  return listen.apply(this, args);
};

before(async () => {
  require(path.join(ROOT, "server.js"));
  // server.js listens once its (stubbed) DB connect resolves.
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`${base}/health`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 20));
    }
  }
  throw new Error("server did not start");
});

const preflight = (origin) =>
  fetch(`${base}/api/stats`, {
    method: "OPTIONS",
    headers: { Origin: origin, "Access-Control-Request-Method": "GET" }
  }).then((r) => r.headers.get("access-control-allow-origin"));

describe("server.js wiring", () => {
  test("CORS: configured and production origins allowed, other Vercel sites refused", async () => {
    assert.equal(await preflight("https://frontend.example.org"), "https://frontend.example.org");
    assert.equal(await preflight("https://aewa-2020-3v1d.vercel.app"), "https://aewa-2020-3v1d.vercel.app");
    assert.equal(await preflight("https://evil-example.vercel.app"), null);
    assert.equal(await preflight("http://localhost:3000"), null);
  });

  test("login rate limit is applied per forwarded client IP", async () => {
    const login = (ip) =>
      fetch(`${base}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": ip },
        body: JSON.stringify({ identifier: "nobody@example.test", password: "x" })
      }).then((r) => r.status);
    for (let i = 0; i < 10; i++) assert.equal(await login("203.0.113.20"), 404);
    assert.equal(await login("203.0.113.20"), 429);
    assert.equal(await login("203.0.113.21"), 404);
  });

  test("contact form limit kicks in after 5 per hour", async () => {
    const send = () =>
      fetch(`${base}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.30" },
        body: JSON.stringify({ name: "N", phone: "9000000000", message: "hi" })
      }).then((r) => r.status);
    for (let i = 0; i < 5; i++) assert.equal(await send(), 200);
    assert.equal(await send(), 429);
  });
});

after(async () => {
  for (const s of servers) {
    s.closeAllConnections();
    await new Promise((resolve) => s.close(resolve));
  }
});
