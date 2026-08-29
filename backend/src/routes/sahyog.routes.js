const express = require("express");
const Sahyog = require("../models/Sahyog");
const { attachUser, requireAuth, requireRole, requirePermission } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");

const router = express.Router();
const ADMIN_ROLES = ["district_team", "state_team", "super_admin"];

// Public list (also used by the admin Sahyog/Sahyog List pages) — when a
// district_team/state_team admin is signed in, hard-locks to their scope;
// anonymous visitors and super_admin can filter/browse everything as before.
router.get("/", attachUser, attachDistrictScope, async (req, res) => {
  const { district, status, reason } = req.query;
  const filter = {};
  if (req.scope) filter.district = { $in: req.scope.districtNames };
  else if (district) filter.district = district;
  if (status) filter.status = status;
  if (reason) filter.reason = reason;

  const cases = await Sahyog.find(filter).sort({ date: -1 }).limit(200);
  const totalAgg = await Sahyog.aggregate([
    { $group: { _id: null, total: { $sum: "$amountCollected" } } }
  ]);

  res.json({ cases, totalDisbursed: totalAgg[0]?.total || 0 });
});

router.post("/", requireAuth, requireRole(...ADMIN_ROLES), requirePermission("sahyog"), attachDistrictScope, async (req, res) => {
  const body = { ...req.body };
  if (req.scope) {
    // district_team can only log cases for their own district; state_team
    // must name a district that's actually inside their state.
    if (req.user.role === "district_team") {
      body.district = req.scope.districtNames[0];
    } else if (!body.district || !req.scope.districtNames.includes(body.district)) {
      return res.status(400).json({ error: "कृपया अपने राज्य के अंदर का जिला चुनें (Please pick a district within your state)." });
    }
  }
  const record = await Sahyog.create(body);
  res.status(201).json({ record });
});

router.patch("/:id", requireAuth, requireRole(...ADMIN_ROLES), requirePermission("sahyog"), attachDistrictScope, async (req, res) => {
  if (req.scope) {
    const existing = await Sahyog.findById(req.params.id).select("district");
    if (!existing || !req.scope.districtNames.includes(existing.district)) {
      return res.status(403).json({ error: "यह मामला आपके क्षेत्र का नहीं है (This case is outside your area)." });
    }
  }
  const record = await Sahyog.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json({ record });
});

router.delete("/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  await Sahyog.findByIdAndDelete(req.params.id);
  res.json({ message: "Sahyog case deleted" });
});

module.exports = router;
