const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];

// Public: active posts only, in display order — the home page's Awareness
// section.
router.get("/", async (_req, res) => {
  const posts = await prisma.awarenessPost.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { createdAt: "desc" }] });
  res.json({ posts: withMongoIds(posts) });
});

// Admin: every post, including inactive ones.
router.get("/admin/all", ...adminOnly, async (_req, res) => {
  const posts = await prisma.awarenessPost.findMany({ orderBy: [{ order: "asc" }, { createdAt: "desc" }] });
  res.json({ posts: withMongoIds(posts) });
});

router.post("/", ...adminOnly, async (req, res) => {
  const titleHi = String(req.body?.titleHi || "").trim();
  const titleEn = String(req.body?.titleEn || "").trim();
  const bodyHi = String(req.body?.bodyHi || "").trim();
  const bodyEn = String(req.body?.bodyEn || "").trim();
  if (!titleHi || !titleEn || !bodyHi || !bodyEn) {
    return res.status(400).json({ error: "Title and body are required in both Hindi and English." });
  }

  const max = await prisma.awarenessPost.aggregate({ _max: { order: true } });
  const post = await prisma.awarenessPost.create({
    data: {
      titleHi,
      titleEn,
      bodyHi,
      bodyEn,
      author: req.body.author ? String(req.body.author).trim() : null,
      authorTitleHi: req.body.authorTitleHi ? String(req.body.authorTitleHi).trim() : null,
      authorTitleEn: req.body.authorTitleEn ? String(req.body.authorTitleEn).trim() : null,
      active: req.body.active !== undefined ? Boolean(req.body.active) : true,
      order: (max._max.order ?? -1) + 1
    }
  });
  res.status(201).json({ post: withMongoIds(post) });
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const data = {};
  if (req.body.titleHi !== undefined) data.titleHi = String(req.body.titleHi).trim();
  if (req.body.titleEn !== undefined) data.titleEn = String(req.body.titleEn).trim();
  if (req.body.bodyHi !== undefined) data.bodyHi = String(req.body.bodyHi).trim();
  if (req.body.bodyEn !== undefined) data.bodyEn = String(req.body.bodyEn).trim();
  if (req.body.author !== undefined) data.author = req.body.author ? String(req.body.author).trim() : null;
  if (req.body.authorTitleHi !== undefined) data.authorTitleHi = req.body.authorTitleHi ? String(req.body.authorTitleHi).trim() : null;
  if (req.body.authorTitleEn !== undefined) data.authorTitleEn = req.body.authorTitleEn ? String(req.body.authorTitleEn).trim() : null;
  if (req.body.active !== undefined) data.active = Boolean(req.body.active);

  try {
    const post = await prisma.awarenessPost.update({ where: { id: req.params.id }, data });
    res.json({ post: withMongoIds(post) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  try {
    await prisma.awarenessPost.delete({ where: { id: req.params.id } });
    res.json({ message: "Post deleted" });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

module.exports = router;
