const express = require("express");
const PaymentConfig = require("../models/PaymentConfig");
const { requireAuth, requireRole } = require("../middleware/auth");
const { saveImage, deleteImage } = require("../config/storage");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("district_admin", "state_admin")];

// Public: joining fees per category, renewal fee, bank details, payment QR.
router.get("/", async (_req, res) => {
  const cfg = await PaymentConfig.getSingleton();
  res.json({ config: cfg });
});

// Admin: update fees / bank details / note.
router.put("/", ...adminOnly, async (req, res) => {
  const cfg = await PaymentConfig.getSingleton();
  const b = req.body || {};

  if (b.joiningFees && typeof b.joiningFees === "object") {
    for (const k of ["A", "B", "C", "D"]) {
      if (b.joiningFees[k] !== undefined) cfg.joiningFees[k] = Number(b.joiningFees[k]) || 0;
    }
  }
  if (b.vyawasthaFee !== undefined) cfg.vyawasthaFee = Number(b.vyawasthaFee) || 0;

  for (const k of ["upiId", "upiPayeeName", "accountHolder", "accountNumber", "ifsc", "branch", "bank", "note"]) {
    if (b[k] !== undefined) cfg[k] = b[k];
  }

  await cfg.save();
  res.json({ config: cfg });
});

// Admin: upload / replace the payment QR image (base64 data URL).
router.post("/qr", ...adminOnly, async (req, res) => {
  try {
    const { fileDataUrl } = req.body;
    if (!fileDataUrl) return res.status(400).json({ error: "No image provided" });

    const cfg = await PaymentConfig.getSingleton();
    const oldPublicId = cfg.qrPublicId;

    const stored = await saveImage(fileDataUrl, "payment");
    cfg.qrImageUrl = stored.url;
    cfg.qrPublicId = stored.publicId;
    await cfg.save();

    if (oldPublicId) {
      try {
        await deleteImage(oldPublicId);
      } catch {}
    }
    res.json({ config: cfg });
  } catch (err) {
    console.error("QR upload failed:", err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

module.exports = router;
