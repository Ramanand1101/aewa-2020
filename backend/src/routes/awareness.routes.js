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
  const title = String(req.body?.title || "").trim();
  const body = String(req.body?.body || "").trim();
  if (!title || !body) return res.status(400).json({ error: "Title and body are required." });

  const max = await prisma.awarenessPost.aggregate({ _max: { order: true } });
  const post = await prisma.awarenessPost.create({
    data: {
      title,
      body,
      author: req.body.author ? String(req.body.author).trim() : null,
      authorTitle: req.body.authorTitle ? String(req.body.authorTitle).trim() : null,
      active: req.body.active !== undefined ? Boolean(req.body.active) : true,
      order: (max._max.order ?? -1) + 1
    }
  });
  res.status(201).json({ post: withMongoIds(post) });
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const data = {};
  if (req.body.title !== undefined) data.title = String(req.body.title).trim();
  if (req.body.body !== undefined) data.body = String(req.body.body).trim();
  if (req.body.author !== undefined) data.author = req.body.author ? String(req.body.author).trim() : null;
  if (req.body.authorTitle !== undefined) data.authorTitle = req.body.authorTitle ? String(req.body.authorTitle).trim() : null;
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
