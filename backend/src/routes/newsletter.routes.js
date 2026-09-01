const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds, ci } = require("../lib/serialize");

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!email) return res.status(400).json({ error: "ईमेल आवश्यक है." });

    const normalized = String(email).toLowerCase().trim();
    const existing = await prisma.newsletter.findUnique({ where: { email: normalized } });
    if (existing) return res.json({ message: "आप पहले से सब्सक्राइब्ड हैं।" });

    await prisma.newsletter.create({ data: { name: name || null, email: normalized } });
    res.status(201).json({ message: "सब्सक्रिप्शन सफल!" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

// Admin-only: list subscribers, searchable + paginated.
router.get("/", requireAuth, requireRole("super_admin"), async (req, res) => {
  const { q, page = 1, limit = 50 } = req.query;
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = Math.min(parseInt(limit, 10) || 50, 200);

  const where = {};
  if (ci(q)) where.OR = [{ name: ci(q) }, { email: ci(q) }];

  const [subscribers, total] = await Promise.all([
    prisma.newsletter.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (pageNum - 1) * limitNum,
      take: limitNum
    }),
    prisma.newsletter.count({ where })
  ]);

  res.json({ subscribers: withMongoIds(subscribers), total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

router.delete("/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  await prisma.newsletter.deleteMany({ where: { id: req.params.id } });
  res.json({ message: "Subscriber removed" });
});

module.exports = router;
