require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

const connectDB = require("./src/config/db");
const authRoutes = require("./src/routes/auth.routes");
const usersRoutes = require("./src/routes/users.routes");
const sahyogRoutes = require("./src/routes/sahyog.routes");
const kanyadanRoutes = require("./src/routes/kanyadan.routes");
const contactRoutes = require("./src/routes/contact.routes");
const uploadRoutes = require("./src/routes/upload.routes");
const statsRoutes = require("./src/routes/stats.routes");
const locationsRoutes = require("./src/routes/locations.routes");
const newsletterRoutes = require("./src/routes/newsletter.routes");
const galleryRoutes = require("./src/routes/gallery.routes");
const paymentRoutes = require("./src/routes/payment.routes");
const paymentsRoutes = require("./src/routes/payments.routes");
const siteSlidesRoutes = require("./src/routes/siteSlides.routes");
const homeContentRoutes = require("./src/routes/homeContent.routes");
const registersRoutes = require("./src/routes/registers.routes");
const bankSmsRoutes = require("./src/routes/bankSms.routes");
const campaignsRoutes = require("./src/routes/campaigns.routes");
const officialsRoutes = require("./src/routes/officials.routes");
const officialCategoriesRoutes = require("./src/routes/officialCategories.routes");
const designationsRoutes = require("./src/routes/designations.routes");
const awarenessRoutes = require("./src/routes/awareness.routes");

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:3001")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// In dev, accept any localhost / 127.0.0.1 port (Next picks 3000/3001/... freely).
const localhostOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
// Any Vercel deployment (production alias + rotating preview URLs).
const vercelOrigin = /^https:\/\/[a-z0-9-]+\.vercel\.app$/i;

function isAllowedOrigin(origin) {
  if (!origin) return true; // curl / Postman / server-to-server
  if (allowedOrigins.includes(origin)) return true;
  if (localhostOrigin.test(origin)) return true;
  if (vercelOrigin.test(origin)) return true;
  return false;
}

app.use(helmet());
app.use(morgan("dev"));
app.use(express.json({ limit: "8mb" })); // 8mb to allow base64 image uploads
app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) return callback(null, true);
      // Don't throw (that yields a 500 with no CORS headers); just deny.
      return callback(null, false);
    },
    credentials: true
  })
);

// Basic rate limiting on auth endpoints to slow down brute-force attempts.
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 50 });
app.use("/api/auth", authLimiter);

app.get("/health", (_req, res) => res.json({ status: "ok" }));

// Uploads now live in Supabase Storage and are served from its public CDN —
// no local static directory to expose here anymore.

app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/sahyog", sahyogRoutes);
app.use("/api/kanyadan", kanyadanRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/locations", locationsRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/gallery", galleryRoutes);
app.use("/api/payment-config", paymentRoutes);
app.use("/api/payments", paymentsRoutes);
app.use("/api/site-slides", siteSlidesRoutes);
app.use("/api/home-content", homeContentRoutes);
app.use("/api/sahyog-registers", registersRoutes);
app.use("/api/bank-sms", bankSmsRoutes);
app.use("/api/campaigns", campaignsRoutes);
app.use("/api/officials", officialsRoutes);
app.use("/api/official-categories", officialCategoriesRoutes);
app.use("/api/designations", designationsRoutes);
app.use("/api/awareness", awarenessRoutes);

app.use((req, res) => res.status(404).json({ error: "Route not found" }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`✔ AEWA backend running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("Failed to connect to the database:", err.message);
    process.exit(1);
  });
