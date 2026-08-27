const express = require("express");
const GalleryItem = require("../models/GalleryItem");
const { requireAuth, requireRole } = require("../middleware/auth");
const { saveImage, deleteImage } = require("../config/storage");

const router = express.Router();
const CATEGORIES = ["news_cutting", "event", "photo", "about"];
const adminOnly = [requireAuth, requireRole("district_admin", "state_admin")];

// Public: visible gallery items, optionally filtered by category.
// Without a category the "about" photos (About-page only) are excluded so they
// don't appear on the homepage gallery.
router.get("/", async (req, res) => {
  const { category, limit } = req.query;
  const filter = { visible: true };
  if (category && CATEGORIES.includes(category)) filter.category = category;
  else filter.category = { $ne: "about" };

  const items = await GalleryItem.find(filter)
    .sort({ order: 1, createdAt: -1 })
    .limit(Math.min(parseInt(limit, 10) || 60, 200));
  res.json({ items });
});

// Admin: every item (including hidden ones) for the management screen.
router.get("/admin/all", ...adminOnly, async (req, res) => {
  const { category } = req.query;
  const filter = {};
  if (category && CATEGORIES.includes(category)) filter.category = category;
  const items = await GalleryItem.find(filter).sort({ order: 1, createdAt: -1 }).limit(500);
  res.json({ items });
});

// Admin: create an item. Accepts either a base64 `fileDataUrl` (uploaded to
// Cloudinary here) or a ready `imageUrl`.
router.post("/", ...adminOnly, async (req, res) => {
  try {
    const { fileDataUrl, imageUrl, title, category, publication, publishedDate, order } = req.body;

    let stored = { url: imageUrl, publicId: undefined, width: undefined, height: undefined };
    if (fileDataUrl) {
      stored = await saveImage(fileDataUrl, "gallery");
    }
    if (!stored.url) return res.status(400).json({ error: "An image file or image URL is required." });

    const item = await GalleryItem.create({
      title,
      imageUrl: stored.url,
      publicId: stored.publicId,
      width: stored.width,
      height: stored.height,
      category: CATEGORIES.includes(category) ? category : "photo",
      publication,
      publishedDate: publishedDate || undefined,
      order: Number(order) || 0
    });
    res.status(201).json({ item });
  } catch (err) {
    console.error("Gallery upload failed:", err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const allowed = (({ title, category, publication, publishedDate, order, visible }) => ({
    title,
    category,
    publication,
    publishedDate,
    order,
    visible
  }))(req.body);
  Object.keys(allowed).forEach((k) => allowed[k] === undefined && delete allowed[k]);

  const item = await GalleryItem.findByIdAndUpdate(req.params.id, allowed, { new: true });
  res.json({ item });
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  const item = await GalleryItem.findById(req.params.id);
  if (!item) return res.status(404).json({ error: "Not found" });
  if (item.publicId) {
    try {
      await deleteImage(item.publicId);
    } catch (err) {
      console.error("Asset delete failed:", err.message);
    }
  }
  await item.deleteOne();
  res.json({ message: "Gallery item deleted" });
});

module.exports = router;
