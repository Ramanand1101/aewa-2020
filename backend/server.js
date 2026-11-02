require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const connectDB = require("./src/config/db");
const { createOriginCheck } = require("./src/config/cors");
const { createLimiters, trustProxySetting } = require("./src/middleware/rateLimits");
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
const registrationReviewRoutes = require("./src/routes/registrationReview.routes");
const gatewayRoutes = require("./src/routes/gateway.routes");

const app = express();
const PORT = process.env.PORT || 5000;

// Client IPs (rate limits, logs) come from Nginx's X-Forwarded-For only —
// see trustProxySetting for what is trusted.
app.set("trust proxy", trustProxySetting());

// See src/config/cors.js for which origins are accepted.
const isAllowedOrigin = createOriginCheck();

app.use(helmet());
app.use(morgan("dev"));
app.use(
  express.json({
    limit: "8mb", // 8mb to allow base64 image uploads
    // Cashfree signs the webhook's exact bytes, so keep them for that route.
    verify(req, _res, buf) {
      if (req.originalUrl.startsWith("/api/pg/webhook")) req.rawBody = buf.toString("utf8");
    }
  })
);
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

// Per-client-IP limits on the abuse-prone endpoints (brute force, signup
// spam, fake payment claims, email relay via contact/guest donation). The
// bank-SMS webhook is left alone — it's authenticated by its shared secret.
const limits = createLimiters();
app.use("/api/auth", limits.auth);
app.post("/api/auth/login", limits.login);
app.post("/api/auth/register", limits.register);
app.post("/api/auth/forgot-password", limits.forgotPassword);
app.post("/api/auth/reset-password", limits.resetPassword);
app.get("/api/auth/txn-available", limits.txnCheck);
app.post("/api/payments", limits.paymentSubmit);
app.post("/api/payments/guest", limits.paymentSubmit);
app.post(/^\/api\/pg\/orders(\/(registration|guest))?$/, limits.gatewayOrder);
app.post(/^\/api\/pg\/orders\/[^/]+\/confirm$/, limits.gatewayConfirm);
app.post("/api/bank-sms/verify", limits.bankVerify);
app.post("/api/contact", limits.contact);
app.post("/api/newsletter", limits.newsletter);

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
app.use("/api/pg", gatewayRoutes);
app.use("/api/site-slides", siteSlidesRoutes);
app.use("/api/home-content", homeContentRoutes);
app.use("/api/sahyog-registers", registersRoutes);
app.use("/api/bank-sms", bankSmsRoutes);
app.use("/api/campaigns", campaignsRoutes);
app.use("/api/officials", officialsRoutes);
app.use("/api/official-categories", officialCategoriesRoutes);
app.use("/api/designations", designationsRoutes);
app.use("/api/awareness", awarenessRoutes);
// Approve/Reject pages behind the links in the "new registration" admin email.
app.use("/api/registration-review", registrationReviewRoutes);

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
