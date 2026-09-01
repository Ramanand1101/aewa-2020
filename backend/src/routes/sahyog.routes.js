const express = require("express");
const prisma = require("../prisma");
const { attachUser, requireAuth, requireRole, requirePermission } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const ADMIN_ROLES = ["district_team", "state_team", "super_admin"];

// Public list (also used by the admin Sahyog / Sahyog List pages).
router.get("/", attachUser, attachDistrictScope, async (req, res) => {
  const { district, status, reason } = req.query;
  const where = {};
  if (req.scope) where.district = { in: req.scope.districtNames };
  else if (district) where.district = district;
  if (status) where.status = status;
  if (reason) where.reason = reason;

  const [cases, totalAgg] = await Promise.all([
    prisma.sahyog.findMany({ where, orderBy: { date: "desc" }, take: 200 }),
    prisma.sahyog.aggregate({ _sum: { amountCollected: true } })
  ]);

  res.json({ cases: withMongoIds(cases), totalDisbursed: totalAgg._sum.amountCollected || 0 });
});

router.post(
  "/",
  requireAuth,
  requireRole(...ADMIN_ROLES),
  requirePermission("sahyog"),
  attachDistrictScope,
  async (req, res) => {
    const body = { ...req.body };
    delete body._id;
    delete body.id;
    if (req.scope) {
      if (req.user.role === "district_team") {
        body.district = req.scope.districtNames[0];
      } else if (!body.district || !req.scope.districtNames.includes(body.district)) {
        return res.status(400).json({ error: "कृपया अपने राज्य के अंदर का जिला चुनें (Please pick a district within your state)." });
      }
    }
    if (body.alertNumber !== undefined) body.alertNumber = Math.trunc(Number(body.alertNumber) || 0);
    if (body.amountCollected !== undefined) body.amountCollected = Number(body.amountCollected) || 0;
    if (typeof body.date === "string" && body.date) body.date = new Date(body.date);
    if (body.category === "") body.category = null;

    const record = await prisma.sahyog.create({ data: body });
    res.status(201).json({ record: withMongoIds(record) });
  }
);

router.patch(
  "/:id",
  requireAuth,
  requireRole(...ADMIN_ROLES),
  requirePermission("sahyog"),
  attachDistrictScope,
  async (req, res) => {
    if (req.scope) {
      const existing = await prisma.sahyog.findUnique({
        where: { id: req.params.id },
        select: { district: true }
      });
      if (!existing || !req.scope.districtNames.includes(existing.district)) {
        return res.status(403).json({ error: "यह मामला आपके क्षेत्र का नहीं है (This case is outside your area)." });
      }
    }
    const body = { ...req.body };
    delete body._id;
    delete body.id;
    if (body.alertNumber !== undefined) body.alertNumber = Math.trunc(Number(body.alertNumber) || 0);
    if (body.amountCollected !== undefined) body.amountCollected = Number(body.amountCollected) || 0;
    if (typeof body.date === "string" && body.date) body.date = new Date(body.date);
    if (body.category === "") body.category = null;

    try {
      const record = await prisma.sahyog.update({ where: { id: req.params.id }, data: body });
      res.json({ record: withMongoIds(record) });
    } catch (err) {
      if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
      throw err;
    }
  }
);

router.delete("/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  await prisma.sahyog.deleteMany({ where: { id: req.params.id } });
  res.json({ message: "Sahyog case deleted" });
});

module.exports = router;
