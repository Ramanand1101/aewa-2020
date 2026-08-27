const express = require("express");
const Newsletter = require("../models/Newsletter");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!email) return res.status(400).json({ error: "ईमेल आवश्यक है." });

    const existing = await Newsletter.findOne({ email });
    if (existing) {
      return res.json({ message: "आप पहले से सब्सक्राइब्ड हैं।" });
    }

    await Newsletter.create({ name, email });
    res.status(201).json({ message: "सब्सक्रिप्शन सफल!" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

// Admin-only: list subscribers, searchable + paginated.
router.get("/", requireAuth, requireRole("district_admin", "state_admin"), async (req, res) => {
  const { q, page = 1, limit = 50 } = req.query;
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = Math.min(parseInt(limit, 10) || 50, 200);

  const filter = {};
  if (q) {
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } }
    ];
  }

  const [subscribers, total] = await Promise.all([
    Newsletter.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Newsletter.countDocuments(filter)
  ]);

  res.json({ subscribers, total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

router.delete("/:id", requireAuth, requireRole("district_admin", "state_admin"), async (req, res) => {
  await Newsletter.findByIdAndDelete(req.params.id);
  res.json({ message: "Subscriber removed" });
});

module.exports = router;
