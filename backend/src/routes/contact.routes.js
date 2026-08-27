const express = require("express");
const ContactMessage = require("../models/ContactMessage");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const { name, phone, message } = req.body;
    if (!name || !phone || !message) {
      return res.status(400).json({ error: "नाम, मोबाइल और संदेश आवश्यक हैं." });
    }
    await ContactMessage.create(req.body);
    res.json({ message: "धन्यवाद! हमारी टीम जल्द ही संपर्क करेगी." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "सर्वर त्रुटि." });
  }
});

// Admin-only: list contact messages, filterable by status + paginated.
router.get("/", requireAuth, requireRole("district_admin", "state_admin"), async (req, res) => {
  const { status, q, page = 1, limit = 20 } = req.query;
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = Math.min(parseInt(limit, 10) || 20, 100);

  const filter = {};
  if (status) filter.status = status;
  if (q) {
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { phone: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { message: { $regex: q, $options: "i" } }
    ];
  }

  const [messages, total] = await Promise.all([
    ContactMessage.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    ContactMessage.countDocuments(filter)
  ]);

  res.json({ messages, total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

router.patch("/:id", requireAuth, requireRole("district_admin", "state_admin"), async (req, res) => {
  const { status } = req.body;
  const message = await ContactMessage.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true }
  );
  res.json({ message });
});

router.delete("/:id", requireAuth, requireRole("state_admin"), async (req, res) => {
  await ContactMessage.findByIdAndDelete(req.params.id);
  res.json({ message: "Message deleted" });
});

module.exports = router;
