const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];
const CATEGORIES = ["A", "B", "C", "D"];

// Public: every designation, grouped in display order — powers the Register
// page's autocomplete + auto category-detect, and the Vyawastha fee page's
// "which posts are in category X" list.
router.get("/", async (_req, res) => {
  const designations = await prisma.designation.findMany({ orderBy: [{ category: "asc" }, { order: "asc" }] });
  res.json({ designations: withMongoIds(designations) });
});

router.post("/", ...adminOnly, async (req, res) => {
  const category = String(req.body?.category || "").toUpperCase();
  const shortForm = String(req.body?.shortForm || "").trim();
  const fullForm = String(req.body?.fullForm || "").trim() || shortForm;
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: "category must be one of A, B, C, D." });
  if (!shortForm) return res.status(400).json({ error: "Short form is required." });

  try {
    const max = await prisma.designation.aggregate({ where: { category }, _max: { order: true } });
    const designation = await prisma.designation.create({
      data: { category, shortForm, fullForm, order: (max._max.order ?? -1) + 1 }
    });
    res.status(201).json({ designation: withMongoIds(designation) });
  } catch (err) {
    if (err.code === "P2002") return res.status(409).json({ error: "This short form already exists in this category." });
    throw err;
  }
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const data = {};
  if (req.body.category !== undefined) {
    const category = String(req.body.category).toUpperCase();
    if (!CATEGORIES.includes(category)) return res.status(400).json({ error: "category must be one of A, B, C, D." });
    data.category = category;
  }
  if (req.body.shortForm !== undefined) data.shortForm = String(req.body.shortForm).trim();
  if (req.body.fullForm !== undefined) data.fullForm = String(req.body.fullForm).trim();

  try {
    const designation = await prisma.designation.update({ where: { id: req.params.id }, data });
    res.json({ designation: withMongoIds(designation) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    if (err.code === "P2002") return res.status(409).json({ error: "This short form already exists in this category." });
    throw err;
  }
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  try {
    await prisma.designation.delete({ where: { id: req.params.id } });
    res.json({ message: "Designation deleted" });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

module.exports = router;
