/** @type {import('next').NextConfig} */
const nextConfig = {
  // `next dev` uses .next; `next build`/`start` use .next-build (set via NEXT_DIST_DIR
  // in package.json). Keeps a production build from corrupting a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "res.cloudinary.com" }
    ]
  }
};

module.exports = nextConfig;
