const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole, requireAnyPermission } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");
const { withMongoIds } = require("../lib/serialize");
const { isRenewalEligible, vyawasthaFeeFor, MAX_PAYMENT_AMOUNT } = require("../lib/membership");
const { isOwnPaymentScreenshotUrl } = require("../config/storage");
const { sendReceiptEmail, sendAdminAlertEmail } = require("../lib/mailer");
const { findTxnUsage, formatTxnUsageMessage, normalizeTokens, isPayeeUpiId, NOT_A_TXN_MESSAGE } = require("../lib/txnDuplicate");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const router = express.Router();
const ADMIN_ROLES = ["district_team", "division_team", "state_team", "super_admin"];

// Purposes a member can self-submit here. Registration writes User.payment*
// directly (see auth.routes.js) and never comes through this route; "legacy"
// only exists from the one-time backfill (scripts/backfillPayments.js) and is
// never created by a live request.
const SUBMITTABLE_PURPOSES = ["donation", "vyawastha", "campaign"];
// One immediate guest receipt per recipient address within this window.
const GUEST_RECEIPT_WINDOW_MS = 24 * 60 * 60 * 1000;

function purposeLabel(purpose, campaign) {
  if (purpose === "campaign") return `Campaign: ${campaign.title}`;
  if (purpose === "vyawastha") return "Vyawastha Shulk Renewal";
  return "Donation";
}

// Shared server-side checks on a submitted payment proof: the screenshot
// must be one this API stored, and the amount a real, plausible number.
// Returns an error message, or null when it's acceptable.
function paymentProofError(screenshotUrl, amount) {
  if (!isOwnPaymentScreenshotUrl(screenshotUrl)) {
    return "कृपया भुगतान का स्क्रीनशॉट फिर से अपलोड करें। (Please upload the payment screenshot again.)";
  }
  const paid = Number(amount);
  if (!Number.isFinite(paid) || paid <= 0 || paid > MAX_PAYMENT_AMOUNT) {
    return "कृपया सही भुगतान राशि दर्ज करें। (Please enter a valid amount paid.)";
  }
  return null;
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
    const { purpose, screenshotUrl, transactionId, transactionIdCandidates, amount, ocrVerified, campaignId, paidOn } = req.body || {};
    if (!SUBMITTABLE_PURPOSES.includes(purpose)) {
      return res.status(400).json({ error: `purpose must be one of: ${SUBMITTABLE_PURPOSES.join(", ")}` });
    }
    if (!screenshotUrl || !String(transactionId || "").trim()) {
      return res.status(400).json({ error: "Payment screenshot and transaction ID are required." });
    }
    const proofError = paymentProofError(screenshotUrl, amount);
    if (proofError) return res.status(400).json({ error: proofError });

    let campaign = null;
    if (purpose === "campaign") {
      if (!campaignId) return res.status(400).json({ error: "campaignId is required for a campaign donation." });
      campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
      if (!campaign || campaign.status !== "active") {
        return res.status(400).json({ error: "This campaign is no longer accepting donations." });
      }
    }

    const txn = String(transactionId).trim();

    // A vyawastha (renewal) submission is only a claim — it never changes the
    // member's status itself. It's accepted only from someone who has been an
    // approved member (active, or lapsed after their cover ended) and only for
    // at least the configured fee; activation then happens on a bank-SMS
    // match (bankSms.routes.js) or an admin's approval (users.routes.js).
    let notes = null;
    if (purpose === "vyawastha") {
      const member = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { status: true, validUntil: true, userType: true }
      });
      if (!member) return res.status(401).json({ error: "Unauthorized" });
      if (!isRenewalEligible(member)) {
        return res.status(403).json({
          error: "आपकी सदस्यता अभी स्वीकृत नहीं है — नवीनीकरण केवल स्वीकृत सदस्य कर सकते हैं। (Renewal is only open to approved members.)"
        });
      }
      const fee = await vyawasthaFeeFor(member.userType);
      const paid = Number(amount);
      if (!Number.isFinite(paid) || paid <= 0 || paid < fee) {
        return res.status(400).json({
          error: `राशि निर्धारित व्यवस्था शुल्क ₹${fee} से कम है। (Amount is below the vyawastha fee of ₹${fee}.)`
        });
      }
      if (member.status !== "active") {
        const open = await prisma.payment.findFirst({
          where: { userId: req.user.id, purpose: "vyawastha", bankVerified: false, createdAt: { gt: member.validUntil } },
          select: { id: true }
        });
        if (open) {
          return res.status(409).json({
            error: "आपका नवीनीकरण पहले ही जमा है और सत्यापन की प्रतीक्षा में है। (Your renewal is already submitted and awaiting verification.)"
          });
        }
      }
      // The member's own "paid on" date is informational only — it's kept
      // with the payment, never written to lastContributionAt.
      if (paidOn && !Number.isNaN(new Date(paidOn).getTime())) notes = `Member-reported payment date: ${String(paidOn).slice(0, 10)}`;
    }

    if (await isPayeeUpiId(txn)) return res.status(400).json({ error: NOT_A_TXN_MESSAGE });
    const existingUsage = await findTxnUsage(txn, transactionIdCandidates);
    if (existingUsage) {
      return res.status(409).json({ error: formatTxnUsageMessage(existingUsage) });
    }

    const payment = await prisma.payment.create({
      data: {
        userId: req.user.id,
        purpose,
        screenshotUrl,
        transactionId: txn,
        transactionIdCandidates: normalizeTokens(txn, transactionIdCandidates),
        amount: Number(amount),
        // Client-side OCR result — a hint for admins, never a verification.
        ocrVerified: ocrVerified === true,
        bankVerified: false,
        notes,
        campaignId: campaign ? campaign.id : null
      }
    });

    // Kept for the pre-existing "last contribution" summary elsewhere — still
    // safe to touch since it's not one of the shared payment* columns.
    if (purpose === "donation") {
      await prisma.user.update({ where: { id: req.user.id }, data: { lastContributionAt: new Date() } });
    }

    // Every self-service payment — donation, vyawastha renewal, or a member's
    // own campaign donation — gets the same emailed, PDF-attached receipt a
    // guest donor gets on the campaign flow below.
    const label = purposeLabel(purpose, campaign);
    prisma.user
      .findUnique({ where: { id: req.user.id }, select: { name: true, email: true } })
      .then((donor) => {
        if (!donor?.email) return;
        flagOcrMismatch({ ocrVerified: ocrVerified === true, who: `${donor.name} (${donor.email})`, label, amount: payment.amount, transactionId: txn });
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
    if (name.length > 100 || phone.length > 20 || email.length > 200) {
      return res.status(400).json({ error: "Name, phone or email is too long." });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: "कृपया एक मान्य ईमेल पता दर्ज करें (Please enter a valid email address)." });
    }
    if (!screenshotUrl || !String(transactionId || "").trim()) {
      return res.status(400).json({ error: "Payment screenshot and transaction ID are required." });
    }
    const proofError = paymentProofError(screenshotUrl, amount);
    if (proofError) return res.status(400).json({ error: proofError });

    const txn = String(transactionId).trim();
    if (await isPayeeUpiId(txn)) return res.status(400).json({ error: NOT_A_TXN_MESSAGE });
    const existingUsage = await findTxnUsage(txn, transactionIdCandidates);
    if (existingUsage) {
      return res.status(409).json({ error: formatTxnUsageMessage(existingUsage) });
    }

    const payment = await prisma.payment.create({
      data: {
        purpose: "campaign",
        campaignId: campaign.id,
        screenshotUrl,
        transactionId: txn,
        transactionIdCandidates: normalizeTokens(txn, transactionIdCandidates),
        amount: Number(amount),
        ocrVerified: ocrVerified === true,
        bankVerified: false,
        guestName: name,
        guestPhone: phone,
        guestEmail: email
      }
    });

    const label = purposeLabel("campaign", campaign);
    flagOcrMismatch({ ocrVerified: ocrVerified === true, who: `${name} (${email}, guest)`, label, amount: payment.amount, transactionId: txn });

    // This endpoint is public, so the immediate receipt is what could turn
    // AEWA's mailbox into a relay for arbitrary addresses. At most one per
    // recipient per day; further donations are still recorded, and a bank-
    // confirmed one still gets its "payment verified" email.
    const recentToSameAddress = await prisma.payment.count({
      where: {
        id: { not: payment.id },
        guestEmail: { equals: email, mode: "insensitive" },
        createdAt: { gte: new Date(Date.now() - GUEST_RECEIPT_WINDOW_MS) }
      }
    });
    if (recentToSameAddress === 0) {
      sendReceiptEmail({
        to: email,
        name,
        amount: payment.amount,
        label,
        transactionId: txn,
        srNo: payment.srNo
      }).catch((err) => console.error("[Payments] guest receipt email failed:", err));
    }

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
// Same access as the member record itself: the Members / Users List areas,
// and only for a member inside the admin's own area.
router.get("/user/:userId", requireAuth, requireRole(...ADMIN_ROLES), requireAnyPermission("members", "users-list"), attachDistrictScope, async (req, res) => {
  if (req.scope) {
    const member = await prisma.user.findUnique({ where: { id: req.params.userId }, select: { postingDistrictId: true } });
    if (!member || !req.scope.districtIds.includes(String(member.postingDistrictId))) {
      return res.status(403).json({ error: "यह सदस्य आपके क्षेत्र का नहीं है (This member is outside your area)." });
    }
  }
  const payments = await prisma.payment.findMany({
    where: { userId: req.params.userId },
    orderBy: { createdAt: "desc" }
  });
  res.json({ payments: withMongoIds(payments) });
});

module.exports = router;
