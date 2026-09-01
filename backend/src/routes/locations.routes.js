const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();

router.get("/states", async (_req, res) => {
  const rows = await prisma.district.findMany({ distinct: ["state"], select: { state: true } });
  const states = rows.map((r) => r.state).sort((a, b) => a.localeCompare(b));
  res.json({ states });
});

router.get("/districts", async (req, res) => {
  const where = req.query.state ? { state: req.query.state } : {};
  const districts = await prisma.district.findMany({
    where,
    select: { id: true, name: true, state: true },
    orderBy: { name: "asc" }
  });
  res.json({ districts: withMongoIds(districts) });
});

router.get("/districts/:districtId/blocks", async (req, res) => {
  const blocks = await prisma.block.findMany({
    where: { districtId: req.params.districtId },
    select: { id: true, name: true },
    orderBy: { name: "asc" }
  });
  res.json({ blocks: withMongoIds(blocks) });
});

// Admin-only: districts with their block counts (for the locations manager).
router.get("/admin/districts", requireAuth, requireRole("super_admin"), async (_req, res) => {
  const [districts, counts] = await Promise.all([
    prisma.district.findMany({ orderBy: { name: "asc" } }),
    prisma.block.groupBy({ by: ["districtId"], _count: { _all: true } })
  ]);
  const countMap = {};
  for (const row of counts) countMap[row.districtId] = row._count._all;
  res.json({
    districts: withMongoIds(districts.map((d) => ({ ...d, blockCount: countMap[d.id] || 0 })))
  });
});

router.post("/districts", requireAuth, requireRole("super_admin"), async (req, res) => {
  const { name, state } = req.body;
  if (!name) return res.status(400).json({ error: "District name is required." });
  const trimmed = name.trim();
  const st = state || "Uttar Pradesh";
  const exists = await prisma.district.findFirst({ where: { name: trimmed, state: st } });
  if (exists) return res.status(409).json({ error: "District already exists." });
  const district = await prisma.district.create({ data: { name: trimmed, state: st } });
  res.status(201).json({ district: withMongoIds(district) });
});

router.post("/districts/:districtId/blocks", requireAuth, requireRole("super_admin"), async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "Block name is required." });
  const district = await prisma.district.findUnique({ where: { id: req.params.districtId } });
  if (!district) return res.status(404).json({ error: "District not found." });
  const block = await prisma.block.create({ data: { name: name.trim(), districtId: district.id } });
  res.status(201).json({ block: withMongoIds(block) });
});

router.delete("/blocks/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  await prisma.block.deleteMany({ where: { id: req.params.id } });
  res.json({ message: "Block deleted" });
});

module.exports = router;
