const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { saveImage, deleteImage } = require("../config/storage");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const CATEGORIES = ["news_cutting", "event", "photo", "about"];
const adminOnly = [requireAuth, requireRole("super_admin")];

// Public: visible gallery items, optionally filtered by category. Without a
// category the "about" photos are excluded (they're About-page only).
router.get("/", async (req, res) => {
  const { category, limit } = req.query;
  const where = { visible: true };
  if (category && CATEGORIES.includes(category)) where.category = category;
  else where.category = { not: "about" };

  const items = await prisma.galleryItem.findMany({
    where,
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    take: Math.min(parseInt(limit, 10) || 60, 200)
  });
  res.json({ items: withMongoIds(items) });
});

// Admin: every item (including hidden ones) for the management screen.
router.get("/admin/all", ...adminOnly, async (req, res) => {
  const { category } = req.query;
  const where = {};
  if (category && CATEGORIES.includes(category)) where.category = category;
  const items = await prisma.galleryItem.findMany({
    where,
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    take: 500
  });
  res.json({ items: withMongoIds(items) });
});

router.post("/", ...adminOnly, async (req, res) => {
  try {
    const { fileDataUrl, imageUrl, title, category, publication, publishedDate, order } = req.body;

    let stored = { url: imageUrl, publicId: undefined, width: undefined, height: undefined };
    if (fileDataUrl) stored = await saveImage(fileDataUrl, "gallery");
    if (!stored.url) return res.status(400).json({ error: "An image file or image URL is required." });

    const item = await prisma.galleryItem.create({
      data: {
        title: title || null,
        imageUrl: stored.url,
        publicId: stored.publicId || null,
        width: stored.width ?? null,
        height: stored.height ?? null,
        category: CATEGORIES.includes(category) ? category : "photo",
        publication: publication || null,
        publishedDate: publishedDate ? new Date(publishedDate) : null,
        order: Number(order) || 0
      }
    });
    res.status(201).json({ item: withMongoIds(item) });
  } catch (err) {
    console.error("Gallery upload failed:", err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const data = {};
  for (const k of ["title", "category", "publication", "order", "visible"]) {
    if (req.body[k] !== undefined) data[k] = req.body[k];
  }
  if (req.body.publishedDate !== undefined) {
    data.publishedDate = req.body.publishedDate ? new Date(req.body.publishedDate) : null;
  }
  if (data.order !== undefined) data.order = Number(data.order) || 0;

  try {
    const item = await prisma.galleryItem.update({ where: { id: req.params.id }, data });
    res.json({ item: withMongoIds(item) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  const item = await prisma.galleryItem.findUnique({ where: { id: req.params.id } });
  if (!item) return res.status(404).json({ error: "Not found" });
  if (item.publicId) {
    try {
      await deleteImage(item.publicId);
    } catch (err) {
      console.error("Asset delete failed:", err.message);
    }
  }
  await prisma.galleryItem.delete({ where: { id: req.params.id } });
  res.json({ message: "Gallery item deleted" });
});

module.exports = router;
