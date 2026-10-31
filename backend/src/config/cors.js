// Which browser origins may call the API.
//
// Previously any *.vercel.app site was accepted — i.e. anyone's Vercel
// project. Now:
//   - CORS_ORIGINS (comma-separated) — the real list; put every production
//     frontend domain here.
//   - The project's own production Vercel URL is always allowed, so the live
//     site keeps working even if CORS_ORIGINS on the server is incomplete.
//   - The project's preview deployments only with CORS_ALLOW_VERCEL_PREVIEWS=true.
//   - localhost (any port) only outside NODE_ENV=production.
const VERCEL_PROJECT = "aewa-2020-3v1d";
const PRODUCTION_FRONTEND = `https://${VERCEL_PROJECT}.vercel.app`;
// The site's real custom domain (Vercel URL above stays allowed too, for
// admin/testing access straight to the Vercel deployment).
const CUSTOM_DOMAINS = ["https://www.aewa2020.org.in", "https://aewa2020.org.in"];
const PREVIEW_ORIGIN = new RegExp(`^https://${VERCEL_PROJECT}-[a-z0-9-]+\\.vercel\\.app$`);
const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function createOriginCheck(env = process.env) {
  const allowed = new Set(
    (env.CORS_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
  allowed.add(PRODUCTION_FRONTEND);
  for (const d of CUSTOM_DOMAINS) allowed.add(d);
  const previews = String(env.CORS_ALLOW_VERCEL_PREVIEWS || "").toLowerCase() === "true";
  const dev = env.NODE_ENV !== "production";

  return function isAllowedOrigin(origin) {
    if (!origin) return true; // curl / server-to-server — no browser, no CORS
    if (allowed.has(origin)) return true;
    if (previews && PREVIEW_ORIGIN.test(origin)) return true;
    if (dev && LOCALHOST_ORIGIN.test(origin)) return true;
    return false;
  };
}

module.exports = { createOriginCheck, PRODUCTION_FRONTEND };
