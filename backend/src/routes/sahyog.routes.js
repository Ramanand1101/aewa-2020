const express = require("express");
const Sahyog = require("../models/Sahyog");
const { attachUser, requireAuth, requireRole } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");

const router = express.Router();

// Public list (also used by the admin Sahyog/Sahyog List pages) — when a
// district_admin is signed in, hard-locks to their own district; anonymous
// visitors and state_admin can filter/browse everything as before.
router.get("/", attachUser, attachDistrictScope, async (req, res) => {
  const { district, status, reason } = req.query;
  const filter = {};
  if (req.districtScope) filter.district = req.districtScope.name;
  else if (district) filter.district = district;
  if (status) filter.status = status;
  if (reason) filter.reason = reason;

  const cases = await Sahyog.find(filter).sort({ date: -1 }).limit(200);
  const totalAgg = await Sahyog.aggregate([
    { $group: { _id: null, total: { $sum: "$amountCollected" } } }
  ]);

  res.json({ cases, totalDisbursed: totalAgg[0]?.total || 0 });
});

router.post(
  "/",
  requireAuth,
  requireRole("district_admin", "state_admin"),
  attachDistrictScope,
  async (req, res) => {
    const body = { ...req.body };
    // A district_admin can only log cases for their own district.
    if (req.districtScope) body.district = req.districtScope.name;
    const record = await Sahyog.create(body);
    res.status(201).json({ record });
  }
);

router.patch(
  "/:id",
  requireAuth,
  requireRole("district_admin", "state_admin"),
  attachDistrictScope,
  async (req, res) => {
    if (req.districtScope) {
      const existing = await Sahyog.findById(req.params.id).select("district");
      if (!existing || existing.district !== req.districtScope.name) {
        return res.status(403).json({ error: "यह मामला आपके जिले का नहीं है (This case is outside your district)." });
      }
    }
    const record = await Sahyog.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ record });
  }
);

router.delete("/:id", requireAuth, requireRole("state_admin"), async (req, res) => {
  await Sahyog.findByIdAndDelete(req.params.id);
  res.json({ message: "Sahyog case deleted" });
});

module.exports = router;
