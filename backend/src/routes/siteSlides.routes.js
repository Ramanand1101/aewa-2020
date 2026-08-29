const express = require("express");
const SiteSlide = require("../models/SiteSlide");
const { requireAuth, requireRole } = require("../middleware/auth");
const { saveImage, deleteImage } = require("../config/storage");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];
const { SECTIONS } = SiteSlide;

function sectionFilter(query) {
  return SECTIONS.includes(query.section) ? { section: query.section } : {};
}

// Public: visible slides for a homepage section (hero background, about
// image, etc.), in display order.
router.get("/", async (req, res) => {
  const slides = await SiteSlide.find({ ...sectionFilter(req.query), visible: true }).sort({ order: 1, createdAt: 1 });
  res.json({ slides });
});

// Admin: every slide (including hidden ones) for the management screen.
router.get("/admin/all", ...adminOnly, async (req, res) => {
  const slides = await SiteSlide.find(sectionFilter(req.query)).sort({ order: 1, createdAt: 1 });
  res.json({ slides });
});

// Admin: upload a new slide. Accepts a base64 `fileDataUrl` (uploaded here)
// or a ready `imageUrl`.
router.post("/", ...adminOnly, async (req, res) => {
  try {
    const { fileDataUrl, imageUrl, section, alt, order } = req.body;
    if (!SECTIONS.includes(section)) {
      return res.status(400).json({ error: `section must be one of: ${SECTIONS.join(", ")}` });
    }

    let stored = { url: imageUrl, publicId: undefined };
    if (fileDataUrl) {
      stored = await saveImage(fileDataUrl, "site");
    }
    if (!stored.url) return res.status(400).json({ error: "An image file or image URL is required." });

    const slide = await SiteSlide.create({
      section,
      imageUrl: stored.url,
      publicId: stored.publicId,
      alt,
      order: Number(order) || 0
    });
    res.status(201).json({ slide });
  } catch (err) {
    console.error("Site slide upload failed:", err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const allowed = (({ alt, order, visible }) => ({ alt, order, visible }))(req.body);
  Object.keys(allowed).forEach((k) => allowed[k] === undefined && delete allowed[k]);

  const slide = await SiteSlide.findByIdAndUpdate(req.params.id, allowed, { new: true });
  res.json({ slide });
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  const slide = await SiteSlide.findById(req.params.id);
  if (!slide) return res.status(404).json({ error: "Not found" });
  if (slide.publicId) {
    try {
      await deleteImage(slide.publicId);
    } catch (err) {
      console.error("Asset delete failed:", err.message);
    }
  }
  await slide.deleteOne();
  res.json({ message: "Slide deleted" });
});

module.exports = router;
