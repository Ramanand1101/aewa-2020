const express = require("express");
const rateLimit = require("express-rate-limit");
const { requireAuth } = require("../middleware/auth");
const { saveImage } = require("../config/storage");

const router = express.Router();

const paymentScreenshotLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

// Accepts a base64 data URL (from <input type=file> read via FileReader) and
// stores it (Cloudinary if configured, otherwise local disk), returning the
// public URL to save on the user doc.
router.post("/", requireAuth, async (req, res) => {
  try {
    const { fileDataUrl, folder } = req.body;
    if (!fileDataUrl) return res.status(400).json({ error: "No file provided" });
    const result = await saveImage(fileDataUrl, (folder || "nsct/users").replace(/^nsct\//, ""));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

// Unauthenticated on purpose — the payer's payment proof has to be uploaded
// during registration, before an account/token exists. Folder is fixed (not
// caller-supplied) so this can't be used to write anywhere else.
router.post("/payment-screenshot", paymentScreenshotLimiter, async (req, res) => {
  try {
    const { fileDataUrl } = req.body;
    if (!fileDataUrl) return res.status(400).json({ error: "No file provided" });
    const result = await saveImage(fileDataUrl, "payment-screenshots");
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

module.exports = router;
