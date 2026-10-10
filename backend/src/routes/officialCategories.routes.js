const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];

const DISTRICT_SELECT = { select: { id: true, name: true } };

// Public: every leadership category with its officials, both in display
// order — powers the sliding "Board of Patrons / Organization Officials /
// Members / State President" rows on the /officials page.
router.get("/", async (req, res) => {
  const categories = await prisma.officialCategory.findMany({
    orderBy: { order: "asc" },
    include: {
      officials: {
        orderBy: { order: "asc" },
        include: { district: DISTRICT_SELECT }
      }
    }
  });
  res.json({ categories: withMongoIds(categories) });
});

router.post("/", ...adminOnly, async (req, res) => {
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ error: "Name is required." });

  const max = await prisma.officialCategory.aggregate({ _max: { order: true } });
  const category = await prisma.officialCategory.create({
    data: { name, order: (max._max.order ?? -1) + 1 }
  });
  res.status(201).json({ category: withMongoIds(category) });
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const data = {};
  if (req.body.name !== undefined) data.name = String(req.body.name).trim();
  try {
    const category = await prisma.officialCategory.update({ where: { id: req.params.id }, data });
    res.json({ category: withMongoIds(category) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

// Bulk reorder — body: { order: [categoryId, categoryId, ...] } in the new
// display order. Writes each category's `order` to its array index.
router.patch("/reorder/all", ...adminOnly, async (req, res) => {
  const order = Array.isArray(req.body?.order) ? req.body.order : [];
  if (!order.length) return res.status(400).json({ error: "order[] is required." });
  await prisma.$transaction(order.map((id, i) => prisma.officialCategory.update({ where: { id }, data: { order: i } })));
  res.json({ message: "Reordered" });
});

// Deleting a category never deletes the officials in it — they just become
// unassigned (categoryId null) again, same as a fresh bulk import.
router.delete("/:id", ...adminOnly, async (req, res) => {
  const category = await prisma.officialCategory.findUnique({ where: { id: req.params.id } });
  if (!category) return res.status(404).json({ error: "Not found" });
  await prisma.officialCategory.delete({ where: { id: req.params.id } });
  res.json({ message: "Category deleted" });
});

module.exports = router;
