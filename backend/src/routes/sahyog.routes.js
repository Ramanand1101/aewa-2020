const express = require("express");
const prisma = require("../prisma");
const { attachUser, requireAuth, requireRole, requirePermission } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");
const { withMongoIds } = require("../lib/serialize");
const { sendStatusUpdateEmail } = require("../lib/mailer");

const router = express.Router();
const ADMIN_ROLES = ["district_team", "division_team", "state_team", "super_admin"];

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

  // Sahyog amounts are for the admin panel only — the public site and
  // members see who was helped, where and when, but not how much.
  if (!req.user || !ADMIN_ROLES.includes(req.user.role)) {
    return res.json({ cases: withMongoIds(cases.map(({ amountCollected, ...c }) => c)) });
  }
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

// Bulk import from a CSV — same fields/rules as the single-record POST above,
// just looped. alertNumber auto-continues from the current max for any row
// that doesn't supply one (mirrors scripts/import-sahyog.js's numbering).
// Best-effort: a bad row is skipped and reported rather than failing the
// whole batch, since a CSV pasted from Excel commonly has a stray blank/typo row.
router.post(
  "/bulk",
  requireAuth,
  requireRole(...ADMIN_ROLES),
  requirePermission("sahyog"),
  attachDistrictScope,
  async (req, res) => {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) return res.status(400).json({ error: "No rows to import." });

    let nextAlert = (await prisma.sahyog.aggregate({ _max: { alertNumber: true } }))._max.alertNumber || 0;
    const created = [];
    const errors = [];

    for (let i = 0; i < rows.length; i++) {
      const row = { ...rows[i] };
      try {
        if (!row.memberName || !String(row.memberName).trim()) throw new Error("Member name is required.");

        let district = row.district;
        if (req.scope) {
          if (req.user.role === "district_team") district = req.scope.districtNames[0];
          else if (!district || !req.scope.districtNames.includes(district)) {
            throw new Error("District must be within your state.");
          }
        }
        if (!district || !String(district).trim()) throw new Error("District is required.");

        let alertNumber;
        if (row.alertNumber) {
          alertNumber = Math.trunc(Number(row.alertNumber));
          nextAlert = Math.max(nextAlert, alertNumber);
        } else {
          nextAlert += 1;
          alertNumber = nextAlert;
        }

        const record = await prisma.sahyog.create({
          data: {
            alertNumber,
            memberName: String(row.memberName).trim(),
            membershipId: row.membershipId ? String(row.membershipId).trim() : null,
            district,
            category: row.category ? String(row.category).trim().toUpperCase() : null,
            reason: row.reason ? String(row.reason).trim().toLowerCase() : "death",
            amountCollected: Number(row.amountCollected) || 0,
            beneficiaryName: row.beneficiaryName ? String(row.beneficiaryName).trim() : null,
            status: row.status ? String(row.status).trim().toLowerCase() : "ongoing",
            remarks: row.remarks ? String(row.remarks).trim() : null,
            date: row.date ? new Date(row.date) : new Date()
          }
        });
        created.push(withMongoIds(record));
      } catch (err) {
        errors.push({ row: i + 1, memberName: row.memberName || "", error: err.message });
      }
    }

    res.status(created.length ? 201 : 400).json({ created: created.length, errors, records: created });
  }
);

router.patch(
  "/:id",
  requireAuth,
  requireRole(...ADMIN_ROLES),
  requirePermission("sahyog"),
  attachDistrictScope,
  async (req, res) => {
    const before = await prisma.sahyog.findUnique({ where: { id: req.params.id }, select: { district: true, status: true, membershipId: true } });
    if (req.scope) {
      if (!before || !req.scope.districtNames.includes(before.district)) {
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

      if (body.status && before && body.status !== before.status && record.membershipId) {
        prisma.user
          .findUnique({ where: { membershipId: record.membershipId }, select: { name: true, email: true } })
          .then((applicant) => {
            if (!applicant?.email) return;
            return sendStatusUpdateEmail({
              to: applicant.email,
              name: applicant.name,
              schemeLabel: "Sahyog",
              status: record.status,
              remarks: record.remarks
            });
          })
          .catch((err) => console.error("[Sahyog] status email failed:", err));
      }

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
