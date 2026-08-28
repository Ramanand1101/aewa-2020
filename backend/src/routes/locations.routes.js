const express = require("express");
const District = require("../models/District");
const Block = require("../models/Block");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/states", async (_req, res) => {
  const states = await District.distinct("state");
  res.json({ states: states.sort((a, b) => a.localeCompare(b)) });
});

router.get("/districts", async (req, res) => {
  const filter = req.query.state ? { state: req.query.state } : {};
  const districts = await District.find(filter).select("name state").sort({ name: 1 });
  res.json({ districts });
});

router.get("/districts/:districtId/blocks", async (req, res) => {
  const blocks = await Block.find({ district: req.params.districtId }).select("name").sort({ name: 1 });
  res.json({ blocks });
});

// Admin-only: districts with their block counts (for the locations manager).
router.get(
  "/admin/districts",
  requireAuth,
  requireRole("district_admin", "state_admin"),
  async (_req, res) => {
    const districts = await District.find().sort({ name: 1 }).lean();
    const counts = await Block.aggregate([{ $group: { _id: "$district", count: { $sum: 1 } } }]);
    const countMap = {};
    for (const row of counts) countMap[String(row._id)] = row.count;
    res.json({
      districts: districts.map((d) => ({ ...d, blockCount: countMap[String(d._id)] || 0 }))
    });
  }
);

router.post("/districts", requireAuth, requireRole("state_admin"), async (req, res) => {
  const { name, state } = req.body;
  if (!name) return res.status(400).json({ error: "District name is required." });
  const exists = await District.findOne({ name: name.trim(), state: state || "Uttar Pradesh" });
  if (exists) return res.status(409).json({ error: "District already exists." });
  const district = await District.create({ name: name.trim(), state });
  res.status(201).json({ district });
});

router.post(
  "/districts/:districtId/blocks",
  requireAuth,
  requireRole("state_admin"),
  async (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "Block name is required." });
    const district = await District.findById(req.params.districtId);
    if (!district) return res.status(404).json({ error: "District not found." });
    const block = await Block.create({ name: name.trim(), district: district._id });
    res.status(201).json({ block });
  }
);

router.delete("/blocks/:id", requireAuth, requireRole("state_admin"), async (req, res) => {
  await Block.findByIdAndDelete(req.params.id);
  res.json({ message: "Block deleted" });
});

module.exports = router;
