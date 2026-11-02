// SEC-16: the security headers next.config.js sends on every page.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { securityHeaders, contentSecurityPolicy } = require("../security-headers");

const byKey = (headers) => Object.fromEntries(headers.map((h) => [h.key, h.value]));
const directive = (csp, name) => csp.split("; ").find((d) => d.startsWith(name + " ")) || "";

test("production sends an enforced CSP plus anti-framing / sniffing headers", () => {
  const h = byKey(securityHeaders({ apiUrl: "https://api.example.org", dev: false, reportOnly: false }));
  assert.ok(h["Content-Security-Policy"]);
  assert.equal(h["Content-Security-Policy-Report-Only"], undefined);
  assert.equal(h["X-Frame-Options"], "DENY");
  assert.equal(h["X-Content-Type-Options"], "nosniff");
  assert.equal(h["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.match(h["Permissions-Policy"], /camera=\(\)/);
});

test("CSP blocks framing, plugins and foreign scripts, but allows the API and OCR CDN", () => {
  const csp = contentSecurityPolicy({ apiUrl: "https://api.example.org/api", dev: false });
  assert.equal(directive(csp, "frame-ancestors"), "frame-ancestors 'none'");
  assert.equal(directive(csp, "object-src"), "object-src 'none'");
  assert.match(directive(csp, "connect-src"), /https:\/\/api\.example\.org(\s|$)/);
  assert.match(directive(csp, "script-src"), /https:\/\/cdn\.jsdelivr\.net/);
  assert.match(directive(csp, "script-src"), /'wasm-unsafe-eval'/);
  assert.match(directive(csp, "worker-src"), /blob:/);
  assert.doesNotMatch(directive(csp, "script-src"), /'unsafe-eval'/);
  assert.doesNotMatch(csp, /\*(?!\.supabase\.co)/); // no wildcard except the Supabase subdomain
});

test("CSP lets Cashfree's checkout load and take the payer to its page", () => {
  const csp = contentSecurityPolicy({ apiUrl: "https://api.example.org", dev: false });
  assert.match(directive(csp, "script-src"), /https:\/\/sdk\.cashfree\.com/);
  assert.match(directive(csp, "connect-src"), /https:\/\/api\.cashfree\.com/);
  assert.match(directive(csp, "form-action"), /https:\/\/sandbox\.cashfree\.com/);
  assert.match(directive(csp, "form-action"), /'self'/);
});

test("dev mode relaxes only what Next's dev server needs", () => {
  const csp = contentSecurityPolicy({ apiUrl: "http://localhost:5000", dev: true });
  assert.match(directive(csp, "script-src"), /'unsafe-eval'/);
  assert.match(directive(csp, "connect-src"), /ws:/);
  assert.match(directive(csp, "connect-src"), /http:\/\/localhost:5000/);
});

test("report-only escape hatch switches the header name, not the policy", () => {
  const h = byKey(securityHeaders({ apiUrl: "https://api.example.org", dev: false, reportOnly: true }));
  assert.equal(h["Content-Security-Policy"], undefined);
  assert.ok(h["Content-Security-Policy-Report-Only"]);
});

test("a bad API URL doesn't produce a broken policy", () => {
  const csp = contentSecurityPolicy({ apiUrl: "not a url", dev: false });
  assert.doesNotMatch(directive(csp, "connect-src"), /not a url|undefined|null/);
  assert.match(directive(csp, "connect-src"), /^connect-src 'self' https:\/\/cdn\.jsdelivr\.net /);
});

test("photos can be fetched for the ID card PDF (not just displayed)", () => {
  const csp = contentSecurityPolicy({ apiUrl: "https://api.example.org", dev: false });
  assert.match(directive(csp, "connect-src"), /https:\/\/\*\.supabase\.co/);
  assert.match(directive(csp, "connect-src"), /https:\/\/res\.cloudinary\.com/);
});

test("next.config.js applies the headers to every route", async () => {
  const config = require(path.join(__dirname, "..", "next.config.js"));
  const rules = await config.headers();
  assert.equal(rules[0].source, "/:path*");
  assert.ok(rules[0].headers.some((h) => h.key === "X-Frame-Options"));
});

test("the Next image optimizer stays disabled (SEC-19: /_next/image advisories)", () => {
  const config = require(path.join(__dirname, "..", "next.config.js"));
  assert.equal(config.images?.unoptimized, true);
  assert.equal(config.images?.remotePatterns, undefined);
});
