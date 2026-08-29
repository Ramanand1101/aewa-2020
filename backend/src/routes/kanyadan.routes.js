const express = require("express");
const Kanyadan = require("../models/Kanyadan");
const { attachUser, requireAuth, requireRole, requirePermission } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");

const router = express.Router();
const ADMIN_ROLES = ["district_team", "state_team", "super_admin"];

router.get("/", attachUser, attachDistrictScope, async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  // Members only see their own applications unless they are admins.
  if (req.user && !ADMIN_ROLES.includes(req.user.role)) {
    filter.membershipId = req.query.membershipId || "__none__";
  }
  // district_team/state_team only see applications within their scope.
  if (req.scope) filter.district = { $in: req.scope.districtNames };
  const entries = await Kanyadan.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ entries });
});

router.post("/", requireAuth, async (req, res) => {
  const entry = await Kanyadan.create(req.body);
  res.status(201).json({ entry });
});

router.patch("/:id", requireAuth, requireRole(...ADMIN_ROLES), requirePermission("kanyadan"), attachDistrictScope, async (req, res) => {
  if (req.scope) {
    const existing = await Kanyadan.findById(req.params.id).select("district");
    if (!existing || !req.scope.districtNames.includes(existing.district)) {
      return res.status(403).json({ error: "यह आवेदन आपके क्षेत्र का नहीं है (This application is outside your area)." });
    }
  }
  const entry = await Kanyadan.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json({ entry });
});

router.delete("/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  await Kanyadan.findByIdAndDelete(req.params.id);
  res.json({ message: "Kanyadan application deleted" });
});

module.exports = router;
