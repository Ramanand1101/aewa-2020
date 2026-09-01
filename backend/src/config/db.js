const prisma = require("../prisma");

// Verifies the Postgres connection at boot (kept as connectDB() so server.js
// doesn't change). Prisma itself connects lazily on first query, but calling
// $connect() here surfaces a bad DATABASE_URL immediately.
async function connectDB() {
  if (!process.env.DATABASE_URL) {
    console.warn("⚠️  DATABASE_URL not set — add the Supabase connection string to .env");
  }
  await prisma.$connect();
  console.log("✔ Postgres (Supabase) connected");
}

module.exports = connectDB;
