const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");
const { nextExpiryDate } = require("../lib/membership");

const router = express.Router();
const ADMIN_ROLES = ["district_team", "division_team", "state_team", "super_admin"];

// Purposes a member can self-submit here. Registration writes User.payment*
// directly (see auth.routes.js) and never comes through this route; "legacy"
// only exists from the one-time backfill (scripts/backfillPayments.js) and is
// never created by a live request.
const SUBMITTABLE_PURPOSES = ["donation", "vyawastha", "campaign"];

// A transaction ID must be usable only once, whether it was already spent on
// registration (User.paymentTransactionId) or on an earlier donation/vyawastha
// payment (a Payment row) — same rule registration's own duplicate check uses.
async function isTxnTaken(txn) {
  if (!txn) return false;
  const [onUser, onPayment] = await Promise.all([
    prisma.user.findFirst({ where: { paymentTransactionId: { equals: txn, mode: "insensitive" } }, select: { id: true } }),
    prisma.payment.findFirst({ where: { transactionId: { equals: txn, mode: "insensitive" } }, select: { id: true } })
  ]);
  return Boolean(onUser || onPayment);
}

// Self: submit a donation/vyawastha payment. Creates its OWN row — never
// touches User.payment* (that's the whole point; see Payment model comment
// in schema.prisma for why).
router.post("/", requireAuth, async (req, res) => {
  try {
    const { purpose, screenshotUrl, transactionId, amount, ocrVerified, campaignId } = req.body || {};
    if (!SUBMITTABLE_PURPOSES.includes(purpose)) {
      return res.status(400).json({ error: `purpose must be one of: ${SUBMITTABLE_PURPOSES.join(", ")}` });
    }
    if (!screenshotUrl || !String(transactionId || "").trim()) {
      return res.status(400).json({ error: "Payment screenshot and transaction ID are required." });
    }

    let campaign = null;
    if (purpose === "campaign") {
      if (!campaignId) return res.status(400).json({ error: "campaignId is required for a campaign donation." });
      campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
      if (!campaign || campaign.status !== "active") {
        return res.status(400).json({ error: "This campaign is no longer accepting donations." });
      }
    }

    const txn = String(transactionId).trim();
    if (await isTxnTaken(txn)) {
      return res.status(409).json({ error: "यह ट्रांजेक्शन आईडी पहले से इस्तेमाल हो चुकी है (This transaction ID has already been used)." });
    }

    const payment = await prisma.payment.create({
      data: {
        userId: req.user.id,
        purpose,
        screenshotUrl,
        transactionId: txn,
        amount: amount !== undefined && amount !== null && amount !== "" ? Number(amount) : null,
        ocrVerified: Boolean(ocrVerified),
        bankVerified: false,
        campaignId: campaign ? campaign.id : null
      }
    });

    // Kept for the pre-existing "last contribution" summary elsewhere — still
    // safe to touch since it's not one of the shared payment* columns.
    if (purpose === "donation") {
      await prisma.user.update({ where: { id: req.user.id }, data: { lastContributionAt: new Date() } });
    }

    // A vyawastha payment is the renewal — push cover to the next 30 Nov
    // cycle and lift a member back out of "pending" if that's why they were
    // there (a lapsed renewal, not an unapproved-signup pending — the
    // dashboard only lets a member reach this submit flow at all if they
    // were previously active, see dashboard/layout.js's gate).
    if (purpose === "vyawastha") {
      await prisma.user.update({
        where: { id: req.user.id },
        data: { validUntil: nextExpiryDate(), status: "active" }
      });
    }

    res.json({ payment: withMongoIds(payment) });
  } catch (err) {
    console.error("[Payments] create failed:", err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

// Self: this member's own payment history for one purpose (newest first) —
// donation/vyawastha dashboard pages read from here now instead of off User.
router.get("/mine", requireAuth, async (req, res) => {
  const { purpose } = req.query;
  const where = { userId: req.user.id };
  if (purpose) where.purpose = purpose;
  const payments = await prisma.payment.findMany({ where, orderBy: { createdAt: "desc" } });
  res.json({ payments: withMongoIds(payments) });
});

// Admin: a member's full payment history across every purpose — the Users
// List detail view's "Payment History" section.
router.get("/user/:userId", requireAuth, requireRole(...ADMIN_ROLES), async (req, res) => {
  const payments = await prisma.payment.findMany({
    where: { userId: req.params.userId },
    orderBy: { createdAt: "desc" }
  });
  res.json({ payments: withMongoIds(payments) });
});

module.exports = router;
