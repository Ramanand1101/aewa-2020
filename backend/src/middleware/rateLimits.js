const rateLimit = require("express-rate-limit");

// Express only believes X-Forwarded-For from proxies listed here. The API
// runs behind Nginx on the same VPS, so the default trusts loopback only:
// the client IP Nginx appends is used, while anything a client puts in the
// header itself is ignored (and if Nginx ever gets bypassed, the socket
// address is used). Set TRUST_PROXY to a hop count or a comma-separated list
// of proxy IPs/subnets if the topology differs. "true" (trust everyone) is
// deliberately not accepted — it would let any client pick its own IP.
function trustProxySetting(value = process.env.TRUST_PROXY) {
  const v = String(value || "").trim();
  if (!v) return "loopback";
  if (/^\d+$/.test(v)) return Number(v);
  if (/^(true|false)$/i.test(v)) return "loopback";
  return v.split(",").map((s) => s.trim()).filter(Boolean);
}

const MINUTE = 60 * 1000;

function limiter(windowMs, limit, message, extra = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: message },
    ...extra
  });
}

const TOO_MANY = "बहुत अधिक प्रयास — कृपया कुछ देर बाद पुनः प्रयास करें। (Too many attempts — please try again later.)";

// Fresh limiter instances (each holds its own in-memory counters, per
// process — run the API as a single process, or move to a shared store).
function createLimiters() {
  return {
    // Everything under /api/auth, incl. /me which every dashboard page calls.
    auth: limiter(15 * MINUTE, 300, TOO_MANY),
    // Only failed logins count, so members who log in fine are never blocked.
    login: limiter(15 * MINUTE, 10, TOO_MANY, { skipSuccessfulRequests: true }),
    register: limiter(60 * MINUTE, 10, TOO_MANY),
    // Each request can send an email, so kept low.
    forgotPassword: limiter(60 * MINUTE, 5, TOO_MANY),
    resetPassword: limiter(15 * MINUTE, 10, TOO_MANY),
    // Debounced while the payer types a transaction ID.
    txnCheck: limiter(15 * MINUTE, 60, TOO_MANY),
    paymentSubmit: limiter(60 * MINUTE, 20, TOO_MANY),
    // Starting an online payment; the status page polls confirm while it waits.
    gatewayOrder: limiter(60 * MINUTE, 20, TOO_MANY),
    gatewayConfirm: limiter(15 * MINUTE, 200, TOO_MANY),
    bankVerify: limiter(15 * MINUTE, 30, TOO_MANY),
    contact: limiter(60 * MINUTE, 5, TOO_MANY),
    newsletter: limiter(60 * MINUTE, 10, TOO_MANY)
  };
}

module.exports = { createLimiters, trustProxySetting };
