// Security headers for every frontend response (wired up in next.config.js).
//
// The Content-Security-Policy is shaped by what the site really loads:
//   - Next.js inlines its bootstrap scripts on statically rendered pages, so
//     'unsafe-inline' scripts are needed (there's no per-request nonce on a
//     static page); dev mode also needs 'unsafe-eval'.
//   - tesseract.js (payment-screenshot OCR) runs in a blob: worker that pulls
//     its worker script, WebAssembly core and language data from
//     cdn.jsdelivr.net — hence blob: workers, 'wasm-unsafe-eval' and the CDN.
//   - Images come from this site, Supabase Storage, the legacy Cloudinary
//     host and the API itself (assetUrl()); data:/blob: for previews/QR.
//   - Online payment: Cashfree's checkout script (sdk.cashfree.com) loads,
//     talks to and sends the payer on to Cashfree's own hosts (CASHFREE).
//   - API calls go to NEXT_PUBLIC_API_URL; the ID card / receipt PDFs fetch()
//     the member's photo from Supabase Storage (or legacy Cloudinary) to embed
//     it, so those hosts are in connect-src too, not just img-src.
// CSP_REPORT_ONLY=true at build time sends the policy as Report-Only instead
// — an escape hatch if a page turns out to need something not listed here.
const JSDELIVR = "https://cdn.jsdelivr.net";
// The checkout script, its API hosts (live and sandbox) and checkout pages.
const CASHFREE = ["https://sdk.cashfree.com", "https://api.cashfree.com", "https://sandbox.cashfree.com", "https://payments.cashfree.com"];
// Razorpay Checkout: the script, its API host and its checkout iframe/CDN.
const RAZORPAY = ["https://checkout.razorpay.com", "https://api.razorpay.com", "https://*.razorpay.com"];

function apiOrigin(apiUrl) {
  try {
    return new URL(apiUrl).origin;
  } catch {
    return null;
  }
}

function contentSecurityPolicy({ apiUrl, dev = false } = {}) {
  const api = apiOrigin(apiUrl);
  const directives = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", JSDELIVR, "https://sdk.cashfree.com", "https://checkout.razorpay.com", "blob:", ...(dev ? ["'unsafe-eval'"] : [])],
    "worker-src": ["'self'", "blob:"],
    "connect-src": ["'self'", JSDELIVR, ...CASHFREE, ...RAZORPAY, "https://*.supabase.co", "https://res.cloudinary.com", ...(api ? [api] : []), ...(dev ? ["ws:"] : [])],
    "img-src": ["'self'", "data:", "blob:", "https://*.supabase.co", "https://res.cloudinary.com", "https://*.razorpay.com", ...(api ? [api] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "font-src": ["'self'", "data:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "frame-src": ["'self'", ...CASHFREE, ...RAZORPAY],
    "form-action": ["'self'", ...CASHFREE, ...RAZORPAY],
    "frame-ancestors": ["'none'"],
    ...(dev ? {} : { "upgrade-insecure-requests": [] })
  };
  return Object.entries(directives)
    .map(([k, v]) => [k, ...v].join(" "))
    .join("; ");
}

function securityHeaders({ apiUrl = process.env.NEXT_PUBLIC_API_URL, dev = process.env.NODE_ENV !== "production", reportOnly = process.env.CSP_REPORT_ONLY === "true" } = {}) {
  return [
    { key: reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", value: contentSecurityPolicy({ apiUrl, dev }) },
    // Clickjacking: the site is never meant to be framed (CSP frame-ancestors
    // above, plus the older header for browsers that only know that one).
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Camera is never used directly (screenshots come from the file picker).
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" }
  ];
}

module.exports = { securityHeaders, contentSecurityPolicy };
