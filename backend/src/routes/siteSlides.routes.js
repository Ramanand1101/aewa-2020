const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { saveImage, deleteImage } = require("../config/storage");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];
const SECTIONS = ["hero", "about", "cause1", "cause2", "cause3", "cause4"];

function sectionWhere(query) {
  return SECTIONS.includes(query.section) ? { section: query.section } : {};
}

// Public: visible slides for a homepage section, in display order.
router.get("/", async (req, res) => {
  const slides = await prisma.siteSlide.findMany({
    where: { ...sectionWhere(req.query), visible: true },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }]
  });
  res.json({ slides: withMongoIds(slides) });
});

// Admin: every slide (including hidden ones) for the management screen.
router.get("/admin/all", ...adminOnly, async (req, res) => {
  const slides = await prisma.siteSlide.findMany({
    where: sectionWhere(req.query),
    orderBy: [{ order: "asc" }, { createdAt: "asc" }]
  });
  res.json({ slides: withMongoIds(slides) });
});

// Admin: upload a new slide. Accepts a base64 `fileDataUrl` or a ready `imageUrl`.
router.post("/", ...adminOnly, async (req, res) => {
  try {
    const { fileDataUrl, imageUrl, section, alt, order } = req.body;
    if (!SECTIONS.includes(section)) {
      return res.status(400).json({ error: `section must be one of: ${SECTIONS.join(", ")}` });
    }

    let stored = { url: imageUrl, publicId: undefined };
    if (fileDataUrl) stored = await saveImage(fileDataUrl, "site");
    if (!stored.url) return res.status(400).json({ error: "An image file or image URL is required." });

    const slide = await prisma.siteSlide.create({
      data: {
        section,
        imageUrl: stored.url,
        publicId: stored.publicId || null,
        alt: alt || null,
        order: Number(order) || 0
      }
    });
    res.status(201).json({ slide: withMongoIds(slide) });
  } catch (err) {
    console.error("Site slide upload failed:", err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const data = {};
  for (const k of ["alt", "order", "visible"]) if (req.body[k] !== undefined) data[k] = req.body[k];
  if (data.order !== undefined) data.order = Number(data.order) || 0;

  try {
    const slide = await prisma.siteSlide.update({ where: { id: req.params.id }, data });
    res.json({ slide: withMongoIds(slide) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  const slide = await prisma.siteSlide.findUnique({ where: { id: req.params.id } });
  if (!slide) return res.status(404).json({ error: "Not found" });
  if (slide.publicId) {
    try {
      await deleteImage(slide.publicId);
    } catch (err) {
      console.error("Asset delete failed:", err.message);
    }
  }
  await prisma.siteSlide.delete({ where: { id: req.params.id } });
  res.json({ message: "Slide deleted" });
});

module.exports = router;
