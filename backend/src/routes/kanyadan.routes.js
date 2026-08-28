const express = require("express");
const Kanyadan = require("../models/Kanyadan");
const { attachUser, requireAuth, requireRole } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");

const router = express.Router();

router.get("/", attachUser, attachDistrictScope, async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  // Members only see their own applications unless they are admins.
  if (req.user && !["district_admin", "state_admin"].includes(req.user.role)) {
    filter.membershipId = req.query.membershipId || "__none__";
  }
  // A district_admin only sees applications from their own district.
  if (req.districtScope) filter.district = req.districtScope.name;
  const entries = await Kanyadan.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ entries });
});

router.post("/", requireAuth, async (req, res) => {
  const entry = await Kanyadan.create(req.body);
  res.status(201).json({ entry });
});

router.patch(
  "/:id",
  requireAuth,
  requireRole("district_admin", "state_admin"),
  attachDistrictScope,
  async (req, res) => {
    if (req.districtScope) {
      const existing = await Kanyadan.findById(req.params.id).select("district");
      if (!existing || existing.district !== req.districtScope.name) {
        return res.status(403).json({ error: "यह आवेदन आपके जिले का नहीं है (This application is outside your district)." });
      }
    }
    const entry = await Kanyadan.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ entry });
  }
);

router.delete("/:id", requireAuth, requireRole("state_admin"), async (req, res) => {
  await Kanyadan.findByIdAndDelete(req.params.id);
  res.json({ message: "Kanyadan application deleted" });
});

module.exports = router;
