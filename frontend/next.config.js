const { securityHeaders } = require("./security-headers");

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders() }];
  },
  // `next dev` uses .next; `next build`/`start` use .next-build (set via NEXT_DIST_DIR
  // in package.json). Keeps a production build from corrupting a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The site never uses next/image (every image is a plain <img>), so the
  // built-in optimizer (/_next/image) is switched off rather than left
  // reachable — it's the component behind several Next 14 advisories,
  // including RCE via crafted SVG/AVIF (SEC-19), and the old remotePatterns
  // let it fetch from any *.supabase.co project, not just AEWA's.
  images: { unoptimized: true }
};

module.exports = nextConfig;
