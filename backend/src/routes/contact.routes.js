const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds, ci } = require("../lib/serialize");
const { sendAdminAlertEmail } = require("../lib/mailer");

const router = express.Router();

const ALLOWED_CREATE = ["name", "email", "phone", "state", "district", "message"];
const MAX_LENGTH = { name: 100, email: 200, phone: 20, state: 100, district: 100, message: 3000 };

router.post("/", async (req, res) => {
  try {
    const { name, phone, message } = req.body;
    if (!name || !phone || !message) {
      return res.status(400).json({ error: "नाम, मोबाइल और संदेश आवश्यक हैं." });
    }
    const data = {};
    for (const k of ALLOWED_CREATE) if (req.body[k] !== undefined) data[k] = String(req.body[k]);
    // Bounded so the public form can't be used to stuff huge payloads into
    // the inbox and the admin alert email.
    for (const [k, max] of Object.entries(MAX_LENGTH)) {
      if (data[k] && data[k].length > max) {
        return res.status(400).json({ error: `${k} is too long (max ${max} characters).` });
      }
    }
    await prisma.contactMessage.create({ data });

    sendAdminAlertEmail({
      subject: "New contact message",
      intro: "Someone submitted the Contact Us form.",
      rows: [
        ["Name", data.name],
        ["Phone", data.phone],
        ["Email", data.email || "—"],
        ["State", data.state || "—"],
        ["District", data.district || "—"],
        ["Message", data.message]
      ]
    }).catch((err) => console.error("[Contact] alert email failed:", err));

    res.json({ message: "धन्यवाद! हमारी टीम जल्द ही संपर्क करेगी." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "सर्वर त्रुटि." });
  }
});

// Admin-only: list contact messages, filterable by status + paginated.
router.get("/", requireAuth, requireRole("super_admin"), async (req, res) => {
  const { status, q, page = 1, limit = 20 } = req.query;
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = Math.min(parseInt(limit, 10) || 20, 100);

  const where = {};
  if (status) where.status = status;
  if (ci(q)) where.OR = [{ name: ci(q) }, { phone: ci(q) }, { email: ci(q) }, { message: ci(q) }];

  const [messages, total] = await Promise.all([
    prisma.contactMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (pageNum - 1) * limitNum,
      take: limitNum
    }),
    prisma.contactMessage.count({ where })
  ]);

  res.json({ messages: withMongoIds(messages), total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

router.patch("/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  try {
    const message = await prisma.contactMessage.update({
      where: { id: req.params.id },
      data: { status: req.body.status }
    });
    res.json({ message: withMongoIds(message) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

router.delete("/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  await prisma.contactMessage.deleteMany({ where: { id: req.params.id } });
  res.json({ message: "Message deleted" });
});

module.exports = router;
