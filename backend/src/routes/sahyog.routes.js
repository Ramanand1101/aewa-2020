const express = require("express");
const Sahyog = require("../models/Sahyog");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/", async (req, res) => {
  const { district, status, reason } = req.query;
  const filter = {};
  if (district) filter.district = district;
  if (status) filter.status = status;
  if (reason) filter.reason = reason;

  const cases = await Sahyog.find(filter).sort({ date: -1 }).limit(200);
  const totalAgg = await Sahyog.aggregate([
    { $group: { _id: null, total: { $sum: "$amountCollected" } } }
  ]);

  res.json({ cases, totalDisbursed: totalAgg[0]?.total || 0 });
});

router.post("/", requireAuth, requireRole("district_admin", "state_admin"), async (req, res) => {
  const record = await Sahyog.create(req.body);
  res.status(201).json({ record });
});

router.patch("/:id", requireAuth, requireRole("district_admin", "state_admin"), async (req, res) => {
  const record = await Sahyog.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json({ record });
});

router.delete("/:id", requireAuth, requireRole("state_admin"), async (req, res) => {
  await Sahyog.findByIdAndDelete(req.params.id);
  res.json({ message: "Sahyog case deleted" });
});

module.exports = router;
