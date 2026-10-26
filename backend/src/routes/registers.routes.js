const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];

const KINDS = ["gift_marriage", "accident", "insurance", "medical", "death", "other"];
const COLS = ["date", "mode", "name", "hq", "company", "givenBy", "amount"];

// rows can be an array of objects, or a pasted spreadsheet block (one row per
// line, cells separated by TAB or comma) in the COLS order.
function parseRows(input) {
  if (Array.isArray(input)) {
    return input
      .map((r) => {
        const o = {};
        for (const c of COLS) o[c] = c === "amount" ? Number(r?.[c]) || 0 : String(r?.[c] ?? "").trim();
        return o;
      })
      .filter((r) => r.name || r.date || r.amount);
  }
  return String(input || "")
    .split("\n")
    .map((line) => line.replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(Boolean)
    .map((line) => {
      const cells = line.includes("\t") ? line.split("\t") : line.split(/\s*,\s*/);
      const o = {};
      COLS.forEach((c, i) => {
        const v = (cells[i] || "").trim();
        o[c] = c === "amount" ? Number(v.replace(/[^\d.]/g, "")) || 0 : v;
      });
      return o;
    })
    .filter((r) => r.name || r.date || r.amount);
}

const TEXT_FIELDS = ["periodHi", "periodEn", "titleHi", "titleEn", "noteHi", "noteEn"];

function cleanBody(b) {
  const data = {};
  if (b.kind !== undefined && KINDS.includes(b.kind)) data.kind = b.kind;
  for (const k of TEXT_FIELDS) if (b[k] !== undefined) data[k] = String(b[k]);
  if (b.flatAmount !== undefined) data.flatAmount = Number(b.flatAmount) || 0;
  if (b.order !== undefined) data.order = Math.trunc(Number(b.order) || 0);
  if (b.visible !== undefined) data.visible = Boolean(b.visible);
  if (b.rows !== undefined) data.rows = parseRows(b.rows);
  return data;
}

// Public: all visible registers.
router.get("/", async (req, res) => {
  const where = { visible: true };
  if (KINDS.includes(req.query.kind)) where.kind = req.query.kind;
  const registers = await prisma.sahyogRegister.findMany({
    where,
    orderBy: [{ order: "asc" }, { createdAt: "desc" }]
  });
  // Public view: no amounts (per-row or the register's flat amount) — those
  // stay on the admin endpoint below.
  const publicRegisters = registers.map(({ flatAmount, rows, ...r }) => ({
    ...r,
    rows: (Array.isArray(rows) ? rows : []).map(({ amount, ...row }) => row)
  }));
  res.json({ registers: withMongoIds(publicRegisters) });
});

router.get("/admin/all", ...adminOnly, async (_req, res) => {
  const registers = await prisma.sahyogRegister.findMany({
    orderBy: [{ kind: "asc" }, { order: "asc" }, { createdAt: "desc" }]
  });
  res.json({ registers: withMongoIds(registers), kinds: KINDS });
});

router.post("/", ...adminOnly, async (req, res) => {
  const data = cleanBody(req.body);
  if (!data.periodHi && !data.periodEn) {
    return res.status(400).json({ error: "period (Hindi or English) is required." });
  }
  data.periodHi = data.periodHi || data.periodEn;
  data.periodEn = data.periodEn || data.periodHi;
  const register = await prisma.sahyogRegister.create({ data });
  res.status(201).json({ register: withMongoIds(register) });
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  try {
    const register = await prisma.sahyogRegister.update({
      where: { id: req.params.id },
      data: cleanBody(req.body)
    });
    res.json({ register: withMongoIds(register) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  await prisma.sahyogRegister.deleteMany({ where: { id: req.params.id } });
  res.json({ message: "Register deleted" });
});

module.exports = router;
