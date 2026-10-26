const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole, requirePermission } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");
const { withMongoIds } = require("../lib/serialize");
const { sendStatusUpdateEmail } = require("../lib/mailer");

const router = express.Router();
const ADMIN_ROLES = ["district_team", "division_team", "state_team", "super_admin"];

const STATUSES = ["applied", "under_review", "approved", "disbursed", "rejected"];
// The only fields an applicant supplies. Who is applying comes from their
// account; status, sanctioned amount and remarks are the admins' to set.
const APPLICANT_FIELDS = ["daughterName", "district", "marriageDate"];
// What an admin reviewing an application may set (PATCH /:id).
const ADMIN_FIELDS = ["status", "amountSanctioned", "remarks"];

// Applications hold family details, so listing always needs a login: a
// member (or anyone passing ?mine=1, e.g. a team admin on their own
// dashboard) sees only applications under their own membership ID, read from
// their account — never from the query string. The full list is for admins
// with the "kanyadan" permission, scoped to their area.
router.get("/", requireAuth, attachDistrictScope, async (req, res) => {
  const me = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { role: true, permissions: true, membershipId: true }
  });
  if (!me) return res.status(401).json({ error: "Unauthorized" });

  const where = {};
  if (req.query.status) {
    if (!STATUSES.includes(req.query.status)) return res.status(400).json({ error: "Invalid status." });
    where.status = req.query.status;
  }

  const ownOnly = req.query.mine !== undefined || !ADMIN_ROLES.includes(me.role);
  if (ownOnly) {
    if (!me.membershipId) return res.json({ entries: [] });
    where.membershipId = me.membershipId;
  } else {
    if (me.role !== "super_admin" && !(me.permissions || []).includes("kanyadan")) {
      return res.status(403).json({ error: "You don't have permission to manage this section." });
    }
    if (req.scope) where.district = { in: req.scope.districtNames };
  }

  const entries = await prisma.kanyadan.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
  res.json({ entries: withMongoIds(entries) });
});

// The scheme is closed to new applications unless KANYADAN_OPEN=true (the
// member-facing pages are switched off in frontend/src/lib/features.js).
// Existing applications stay readable and reviewable.
router.post("/", requireAuth, async (req, res) => {
  if (process.env.KANYADAN_OPEN !== "true") {
    return res.status(403).json({ error: "कन्यादान योजना में अभी नए आवेदन बंद हैं। (Kanyadan applications are currently closed.)" });
  }
  const me = await prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true, membershipId: true } });
  if (!me?.membershipId) {
    return res.status(403).json({ error: "केवल पंजीकृत सदस्य आवेदन कर सकते हैं (Only registered members can apply)." });
  }

  const body = req.body || {};
  // Applicant name / membership ID are tolerated only as the caller's own
  // values echoed back; anything else outside the allow-list is refused.
  const forbidden = Object.keys(body).filter(
    (k) =>
      !APPLICANT_FIELDS.includes(k) &&
      !(k === "applicantName" && body[k] === me.name) &&
      !(k === "membershipId" && body[k] === me.membershipId)
  );
  if (forbidden.length) {
    return res.status(403).json({ error: `These fields can't be set by an applicant: ${forbidden.join(", ")}`, fields: forbidden });
  }

  const daughterName = String(body.daughterName || "").trim();
  const district = String(body.district || "").trim();
  if (!daughterName || !district) {
    return res.status(400).json({ error: "बेटी का नाम और जिला आवश्यक हैं (Daughter's name and district are required)." });
  }
  let marriageDate = null;
  if (body.marriageDate) {
    marriageDate = new Date(body.marriageDate);
    if (Number.isNaN(marriageDate.getTime())) return res.status(400).json({ error: "Invalid marriage date." });
  }

  const entry = await prisma.kanyadan.create({
    data: { applicantName: me.name, membershipId: me.membershipId, daughterName, district, marriageDate }
  });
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
    if (!before) return res.status(404).json({ error: "Not found" });

    // Reviewing an application means its decision fields only — who applied,
    // for which daughter, and in which district (which is also what scopes it
    // to a team) are never rewritten here.
    const incoming = req.body || {};
    const forbidden = Object.keys(incoming).filter((k) => !ADMIN_FIELDS.includes(k));
    if (forbidden.length) {
      return res.status(403).json({ error: `These fields can't be changed here: ${forbidden.join(", ")}`, fields: forbidden });
    }
    const body = {};
    if (incoming.status !== undefined) {
      if (!STATUSES.includes(incoming.status)) return res.status(400).json({ error: "Invalid status." });
      body.status = incoming.status;
    }
    if (incoming.amountSanctioned !== undefined) {
      if (incoming.amountSanctioned === null || incoming.amountSanctioned === "") {
        body.amountSanctioned = null;
      } else {
        const amt = Number(incoming.amountSanctioned);
        if (!Number.isFinite(amt) || amt < 0) return res.status(400).json({ error: "Invalid sanctioned amount." });
        body.amountSanctioned = amt;
      }
    }
    if (incoming.remarks !== undefined) body.remarks = incoming.remarks === null ? null : String(incoming.remarks).slice(0, 2000);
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
