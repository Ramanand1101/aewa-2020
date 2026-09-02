const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];

// members can arrive as an array of {name, detail} or as a plain text block
// (one "Name — Detail" per line). Normalise to [{ name, detail }].
function parseMembers(input) {
  if (Array.isArray(input)) {
    return input
      .map((m) => ({
        name: String(m?.name || "").trim(),
        detail: String(m?.detail || "").trim() || null
      }))
      .filter((m) => m.name);
  }
  return String(input || "")
    .split("\n")
    .map((line) => line.replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(Boolean)
    .map((line) => {
      const [name, ...rest] = line.split(/\s+[—–-]\s+/);
      return { name: name.trim(), detail: rest.join(" - ").trim() || null };
    })
    .filter((m) => m.name);
}

const EDITABLE = ["periodHi", "periodEn", "noteHi", "noteEn", "perMember", "order", "visible"];

function cleanBody(b) {
  const data = {};
  for (const k of EDITABLE) {
    if (b[k] === undefined) continue;
    if (k === "perMember") data[k] = Number(b[k]) || 0;
    else if (k === "order") data[k] = Math.trunc(Number(b[k]) || 0);
    else if (k === "visible") data[k] = Boolean(b[k]);
    else data[k] = String(b[k]);
  }
  if (b.members !== undefined) data.members = parseMembers(b.members);
  return data;
}

// Public: all visible batches, newest period first.
router.get("/", async (_req, res) => {
  const batches = await prisma.accidentAidBatch.findMany({
    where: { visible: true },
    orderBy: [{ order: "asc" }, { createdAt: "desc" }]
  });
  res.json({ batches: withMongoIds(batches) });
});

// Admin: every batch.
router.get("/admin/all", ...adminOnly, async (_req, res) => {
  const batches = await prisma.accidentAidBatch.findMany({
    orderBy: [{ order: "asc" }, { createdAt: "desc" }]
  });
  res.json({ batches: withMongoIds(batches) });
});

router.post("/", ...adminOnly, async (req, res) => {
  const data = cleanBody(req.body);
  if (!data.periodHi && !data.periodEn) {
    return res.status(400).json({ error: "period (Hindi or English) is required." });
  }
  data.periodHi = data.periodHi || data.periodEn;
  data.periodEn = data.periodEn || data.periodHi;
  const batch = await prisma.accidentAidBatch.create({ data });
  res.status(201).json({ batch: withMongoIds(batch) });
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  try {
    const batch = await prisma.accidentAidBatch.update({
      where: { id: req.params.id },
      data: cleanBody(req.body)
    });
    res.json({ batch: withMongoIds(batch) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  await prisma.accidentAidBatch.deleteMany({ where: { id: req.params.id } });
  res.json({ message: "Batch deleted" });
});

module.exports = router;
