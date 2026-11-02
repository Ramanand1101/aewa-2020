const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { saveImage, deleteImage } = require("../config/storage");
const { getPaymentConfig } = require("../lib/singletons");
const { withMongoIds } = require("../lib/serialize");
const cashfree = require("../lib/cashfree");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];
const SCALARS = ["upiId", "upiPayeeName", "accountHolder", "accountNumber", "ifsc", "branch", "bank", "note"];

// Public: joining fees per category, renewal fee, bank details, payment QR.
router.get("/", async (_req, res) => {
  const cfg = await getPaymentConfig();
  // gateway.enabled: pay online through Cashfree instead of QR + screenshot.
  res.json({ config: { ...withMongoIds(cfg), gateway: cashfree.publicConfig() } });
});

// Admin: update fees / bank details / note.
router.put("/", ...adminOnly, async (req, res) => {
  const cfg = await getPaymentConfig();
  const b = req.body || {};
  const data = {};

  if (b.joiningFees && typeof b.joiningFees === "object") {
    const fees = { ...(cfg.joiningFees || {}) };
    for (const k of ["A", "B", "C", "D"]) {
      if (b.joiningFees[k] !== undefined) fees[k] = Number(b.joiningFees[k]) || 0;
    }
    data.joiningFees = fees;
  }
  if (b.vyawasthaFees && typeof b.vyawasthaFees === "object") {
    const vFees = { ...(cfg.vyawasthaFees || {}) };
    for (const k of ["A", "B", "C", "D"]) {
      if (b.vyawasthaFees[k] !== undefined) vFees[k] = Number(b.vyawasthaFees[k]) || 0;
    }
    data.vyawasthaFees = vFees;
  }
  for (const k of SCALARS) if (b[k] !== undefined) data[k] = b[k];

  const updated = await prisma.paymentConfig.update({ where: { id: "singleton" }, data });
  res.json({ config: withMongoIds(updated) });
});

// Admin: upload / replace the payment QR image (base64 data URL).
router.post("/qr", ...adminOnly, async (req, res) => {
  try {
    const { fileDataUrl } = req.body;
    if (!fileDataUrl) return res.status(400).json({ error: "No image provided" });

    const cfg = await getPaymentConfig();
    const oldPublicId = cfg.qrPublicId;

    const stored = await saveImage(fileDataUrl, "payment");
    const updated = await prisma.paymentConfig.update({
      where: { id: "singleton" },
      data: { qrImageUrl: stored.url, qrPublicId: stored.publicId }
    });

    if (oldPublicId) {
      try {
        await deleteImage(oldPublicId);
      } catch {}
    }
    res.json({ config: withMongoIds(updated) });
  } catch (err) {
    console.error("QR upload failed:", err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

module.exports = router;
