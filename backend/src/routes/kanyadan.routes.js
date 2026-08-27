const express = require("express");
const Kanyadan = require("../models/Kanyadan");
const { attachUser, requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/", attachUser, async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  // Members only see their own applications unless they are admins.
  if (req.user && !["district_admin", "state_admin"].includes(req.user.role)) {
    filter.membershipId = req.query.membershipId || "__none__";
  }
  const entries = await Kanyadan.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ entries });
});

router.post("/", requireAuth, async (req, res) => {
  const entry = await Kanyadan.create(req.body);
  res.status(201).json({ entry });
});

router.patch("/:id", requireAuth, requireRole("district_admin", "state_admin"), async (req, res) => {
  const entry = await Kanyadan.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json({ entry });
});

router.delete("/:id", requireAuth, requireRole("state_admin"), async (req, res) => {
  await Kanyadan.findByIdAndDelete(req.params.id);
  res.json({ message: "Kanyadan application deleted" });
});

module.exports = router;
