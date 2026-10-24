const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");
const { nextExpiryDate } = require("../lib/membership");
const { sendReceiptEmail, sendAdminAlertEmail } = require("../lib/mailer");
const { isTxnTaken, normalizeTokens } = require("../lib/txnDuplicate");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const router = express.Router();
const ADMIN_ROLES = ["district_team", "division_team", "state_team", "super_admin"];

// Purposes a member can self-submit here. Registration writes User.payment*
// directly (see auth.routes.js) and never comes through this route; "legacy"
// only exists from the one-time backfill (scripts/backfillPayments.js) and is
// never created by a live request.
const SUBMITTABLE_PURPOSES = ["donation", "vyawastha", "campaign"];

function purposeLabel(purpose, campaign) {
  if (purpose === "campaign") return `Campaign: ${campaign.title}`;
  if (purpose === "vyawastha") return "Vyawastha Shulk Renewal";
  return "Donation";
}

// A submission whose client-side OCR check didn't confirm the screenshot is
// worth a human glance — not blocked (the member may just have a slightly
// unclear screenshot), just flagged.
function flagOcrMismatch({ ocrVerified, who, label, amount, transactionId }) {
  if (ocrVerified) return;
  sendAdminAlertEmail({
    subject: "Payment screenshot didn't auto-verify",
    intro: "A payment was submitted whose screenshot OCR check did not confirm the amount/transaction ID — worth a manual look.",
    rows: [
      ["From", who],
      ["For", label],
      ["Amount", amount != null ? `₹${Number(amount).toLocaleString("en-IN")}` : "—"],
      ["Transaction ID", transactionId || "—"]
    ]
  }).catch((err) => console.error("[Payments] OCR-mismatch alert failed:", err));
}

// Self: submit a donation/vyawastha payment. Creates its OWN row — never
// touches User.payment* (that's the whole point; see Payment model comment
// in schema.prisma for why).
router.post("/", requireAuth, async (req, res) => {
  try {
    const { purpose, screenshotUrl, transactionId, transactionIdCandidates, amount, ocrVerified, campaignId } = req.body || {};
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
    if (await isTxnTaken(txn, transactionIdCandidates)) {
      return res.status(409).json({ error: "यह ट्रांजेक्शन आईडी पहले से इस्तेमाल हो चुकी है (This transaction ID has already been used)." });
    }

    const payment = await prisma.payment.create({
      data: {
        userId: req.user.id,
        purpose,
        screenshotUrl,
        transactionId: txn,
        transactionIdCandidates: normalizeTokens(txn, transactionIdCandidates),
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

    // Every self-service payment — donation, vyawastha renewal, or a member's
    // own campaign donation — gets the same emailed, PDF-attached receipt a
    // guest donor gets on the campaign flow below.
    const label = purposeLabel(purpose, campaign);
    prisma.user
      .findUnique({ where: { id: req.user.id }, select: { name: true, email: true } })
      .then((donor) => {
        if (!donor?.email) return;
        flagOcrMismatch({ ocrVerified: Boolean(ocrVerified), who: `${donor.name} (${donor.email})`, label, amount: payment.amount, transactionId: txn });
        return sendReceiptEmail({
          to: donor.email,
          name: donor.name,
          amount: payment.amount,
          label,
          transactionId: txn,
          srNo: payment.srNo
        });
      })
      .catch((err) => console.error("[Payments] receipt email failed:", err));

    res.json({ payment: withMongoIds(payment) });
  } catch (err) {
    console.error("[Payments] create failed:", err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

// Public: a non-member donates to a campaign. No User row to attach to, so
// name/phone/email are captured on the Payment row itself (guestName/Phone/
// Email) and a receipt is emailed immediately on submit, same as a logged-in
// member's campaign donation above.
router.post("/guest", async (req, res) => {
  try {
    const { campaignId, screenshotUrl, transactionId, transactionIdCandidates, amount, ocrVerified, guestName, guestPhone, guestEmail } =
      req.body || {};
    if (!campaignId) return res.status(400).json({ error: "campaignId is required for a campaign donation." });
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign || campaign.status !== "active") {
      return res.status(400).json({ error: "This campaign is no longer accepting donations." });
    }

    const name = String(guestName || "").trim();
    const phone = String(guestPhone || "").trim();
    const email = String(guestEmail || "").trim();
    if (!name || !phone || !email) {
      return res.status(400).json({ error: "कृपया नाम, फ़ोन नंबर और ईमेल भरें (Please fill in your name, phone number and email)." });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: "कृपया एक मान्य ईमेल पता दर्ज करें (Please enter a valid email address)." });
    }
    if (!screenshotUrl || !String(transactionId || "").trim()) {
      return res.status(400).json({ error: "Payment screenshot and transaction ID are required." });
    }

    const txn = String(transactionId).trim();
    if (await isTxnTaken(txn, transactionIdCandidates)) {
      return res.status(409).json({ error: "यह ट्रांजेक्शन आईडी पहले से इस्तेमाल हो चुकी है (This transaction ID has already been used)." });
    }

    const payment = await prisma.payment.create({
      data: {
        purpose: "campaign",
        campaignId: campaign.id,
        screenshotUrl,
        transactionId: txn,
        transactionIdCandidates: normalizeTokens(txn, transactionIdCandidates),
        amount: amount !== undefined && amount !== null && amount !== "" ? Number(amount) : null,
        ocrVerified: Boolean(ocrVerified),
        bankVerified: false,
        guestName: name,
        guestPhone: phone,
        guestEmail: email
      }
    });

    const label = purposeLabel("campaign", campaign);
    flagOcrMismatch({ ocrVerified: Boolean(ocrVerified), who: `${name} (${email}, guest)`, label, amount: payment.amount, transactionId: txn });
    sendReceiptEmail({
      to: email,
      name,
      amount: payment.amount,
      label,
      transactionId: txn,
      srNo: payment.srNo
    }).catch((err) => console.error("[Payments] guest receipt email failed:", err));

    res.json({ payment: withMongoIds(payment) });
  } catch (err) {
    console.error("[Payments] guest create failed:", err);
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
