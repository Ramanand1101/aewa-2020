const express = require("express");
const prisma = require("../prisma");
const { attachUser, requireAuth, requireRole, requirePermission } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");
const { withMongoIds } = require("../lib/serialize");
const { sendStatusUpdateEmail } = require("../lib/mailer");

const router = express.Router();
const ADMIN_ROLES = ["district_team", "division_team", "state_team", "super_admin"];

router.get("/", attachUser, attachDistrictScope, async (req, res) => {
  const where = {};
  if (req.query.status) where.status = req.query.status;
  if (req.user && !ADMIN_ROLES.includes(req.user.role)) {
    where.membershipId = req.query.membershipId || "__none__";
  }
  if (req.scope) where.district = { in: req.scope.districtNames };

  const entries = await prisma.kanyadan.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
  res.json({ entries: withMongoIds(entries) });
});

router.post("/", requireAuth, async (req, res) => {
  const body = { ...req.body };
  delete body._id;
  delete body.id;
  if (typeof body.marriageDate === "string" && body.marriageDate) body.marriageDate = new Date(body.marriageDate);
  if (body.amountSanctioned !== undefined && body.amountSanctioned !== null && body.amountSanctioned !== "") {
    body.amountSanctioned = Number(body.amountSanctioned);
  }
  const entry = await prisma.kanyadan.create({ data: body });
  res.status(201).json({ entry: withMongoIds(entry) });
});

router.patch(
  "/:id",
  requireAuth,
  requireRole(...ADMIN_ROLES),
  requirePermission("kanyadan"),
  attachDistrictScope,
  async (req, res) => {
    const before = await prisma.kanyadan.findUnique({ where: { id: req.params.id }, select: { district: true, status: true, membershipId: true } });
    if (req.scope) {
      if (!before || !req.scope.districtNames.includes(before.district)) {
        return res.status(403).json({ error: "यह आवेदन आपके क्षेत्र का नहीं है (This application is outside your area)." });
      }
    }
    const body = { ...req.body };
    delete body._id;
    delete body.id;
    if (typeof body.marriageDate === "string" && body.marriageDate) body.marriageDate = new Date(body.marriageDate);
    if (body.amountSanctioned !== undefined && body.amountSanctioned !== null && body.amountSanctioned !== "") {
      body.amountSanctioned = Number(body.amountSanctioned);
    }
    try {
      const entry = await prisma.kanyadan.update({ where: { id: req.params.id }, data: body });

      // Neither scheme stores its applicant's email directly — look it up by
      // membershipId, and just skip the email if it doesn't resolve to a
      // member (a free-text/legacy entry, say).
      if (body.status && before && body.status !== before.status && entry.membershipId) {
        prisma.user
          .findUnique({ where: { membershipId: entry.membershipId }, select: { name: true, email: true } })
          .then((applicant) => {
            if (!applicant?.email) return;
            return sendStatusUpdateEmail({
              to: applicant.email,
              name: applicant.name,
              schemeLabel: "Kanyadan Yojana",
              status: entry.status,
              remarks: entry.remarks
            });
          })
          .catch((err) => console.error("[Kanyadan] status email failed:", err));
      }

      res.json({ entry: withMongoIds(entry) });
    } catch (err) {
      if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
      throw err;
    }
  }
);

router.delete("/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  await prisma.kanyadan.deleteMany({ where: { id: req.params.id } });
  res.json({ message: "Kanyadan application deleted" });
});

module.exports = router;
