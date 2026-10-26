const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");
const { extractUtr, extractAmount, isCreditSms, normalizeUtr } = require("../lib/bankSms");
const { sendPaymentVerifiedEmail } = require("../lib/mailer");
const { nextExpiryDate, isRenewalEligible, vyawasthaFeeFor } = require("../lib/membership");

const router = express.Router();

function validDate(d) {
  return d instanceof Date && !Number.isNaN(d.getTime());
}

// Called by an Android "SMS to Webhook" style app running on the phone that
// receives the bank's payment-credit SMS. Protected by a shared secret
// (never trust the request's own claimed `sender` for auth) — if the secret
// isn't configured at all, fail closed rather than accepting unauthenticated
// writes.
router.post("/webhook", async (req, res) => {
  const expected = process.env.BANK_SMS_WEBHOOK_SECRET;
  const provided = req.headers["x-webhook-secret"];
  if (!expected || provided !== expected) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const b = req.body || {};
  const sender = String(b.sender || b.from || "").trim();
  const smsBody = String(b.message || b.text || b.msg || b.body || "").trim();
  if (!smsBody) return res.status(400).json({ error: "No message body" });

  const rawTs = b.timestamp ?? b.time ?? b.receivedAt;
  const parsedTs = rawTs ? new Date(Number(rawTs) || rawTs) : null;
  const smsTimestamp = validDate(parsedTs) ? parsedTs : null;

  if (!isCreditSms(smsBody)) {
    await prisma.bankSms.create({ data: { sender, smsBody, status: "ignored", smsTimestamp } });
    return res.json({ saved: true, status: "ignored" });
  }

  const utrNumber = extractUtr(smsBody);
  const amount = extractAmount(smsBody);

  const record = await prisma.bankSms.create({
    data: { sender, smsBody, utrNumber, amount, smsTimestamp }
  });

  let matched = false;
  if (utrNumber && amount) {
    const utrNorm = normalizeUtr(utrNumber);
    // The payer's chosen ID is often the UPI app's own transaction ID, not
    // the bank UTR the SMS carries — the UTR is then one of the other
    // numbers OCR found on the screenshot, kept as candidates.
    const hasUtr = (chosen, candidates) => [chosen, ...(candidates || [])].some((t) => t && normalizeUtr(t) === utrNorm);

    // Registration payments (User.paymentTransactionId) and every donation/
    // vyawastha payment (its own Payment row) are both eligible — a real bank
    // credit SMS should verify whichever of them it's actually for.
    const [userCandidates, paymentCandidates] = await Promise.all([
      prisma.user.findMany({
        where: { paymentTransactionId: { not: null }, paymentBankVerified: false },
        select: { id: true, paymentTransactionId: true, paymentTransactionIdCandidates: true, paymentAmount: true, name: true, email: true, userType: true }
      }),
      prisma.payment.findMany({
        where: { transactionId: { not: null }, bankVerified: false },
        select: { id: true, userId: true, transactionId: true, transactionIdCandidates: true, amount: true, purpose: true, guestName: true, guestEmail: true, campaignId: true }
      })
    ]);

    const userHit = userCandidates.find(
      (u) => hasUtr(u.paymentTransactionId, u.paymentTransactionIdCandidates) && Number(u.paymentAmount) === Number(amount)
    );
    if (userHit) {
      await prisma.user.update({ where: { id: userHit.id }, data: { paymentBankVerified: true } });
      await prisma.bankSms.update({ where: { id: record.id }, data: { status: "matched", matchedUserId: userHit.id } });
      matched = true;
      if (userHit.email) {
        sendPaymentVerifiedEmail({
          to: userHit.email,
          name: userHit.name,
          amount: userHit.paymentAmount,
          label: `Registration — Category ${userHit.userType}`,
          transactionId: userHit.paymentTransactionId
        }).catch((err) => console.error("[BankSms] verified email failed:", err));
      }
    } else {
      const paymentHit = paymentCandidates.find(
        (p) => hasUtr(p.transactionId, p.transactionIdCandidates) && Number(p.amount) === Number(amount)
      );
      if (paymentHit) {
        // A bank-confirmed vyawastha payment is the one thing (besides an
        // admin's approval) that renews a membership — and only for a member
        // eligible to renew, for at least the configured fee.
        let renewal = null;
        if (paymentHit.purpose === "vyawastha" && paymentHit.userId) {
          const member = await prisma.user.findUnique({
            where: { id: paymentHit.userId },
            select: { status: true, validUntil: true, userType: true }
          });
          if (isRenewalEligible(member) && Number(amount) >= (await vyawasthaFeeFor(member.userType))) {
            renewal = { validUntil: nextExpiryDate(), status: "active", lastContributionAt: new Date() };
          }
        }
        await prisma.$transaction([
          prisma.payment.update({ where: { id: paymentHit.id }, data: { bankVerified: true } }),
          prisma.bankSms.update({ where: { id: record.id }, data: { status: "matched", matchedUserId: paymentHit.userId } }),
          ...(renewal ? [prisma.user.update({ where: { id: paymentHit.userId }, data: renewal })] : [])
        ]);
        matched = true;

        let to = paymentHit.guestEmail;
        let name = paymentHit.guestName;
        if (!to && paymentHit.userId) {
          const donor = await prisma.user.findUnique({ where: { id: paymentHit.userId }, select: { name: true, email: true } });
          to = donor?.email;
          name = donor?.name;
        }
        if (to) {
          let label = paymentHit.purpose === "vyawastha" ? "Vyawastha Shulk Renewal" : paymentHit.purpose === "donation" ? "Donation" : "Campaign donation";
          if (paymentHit.purpose === "campaign" && paymentHit.campaignId) {
            const campaign = await prisma.campaign.findUnique({ where: { id: paymentHit.campaignId }, select: { title: true } });
            if (campaign) label = `Campaign: ${campaign.title}`;
          }
          sendPaymentVerifiedEmail({ to, name, amount: paymentHit.amount, label, transactionId: paymentHit.transactionId }).catch((err) =>
            console.error("[BankSms] verified email failed:", err)
          );
        }
      }
    }
  }

  res.json({ saved: true, matched, utrNumber, amount });
});

// Public: the frontend sends the UTR the payer typed in, gets back whether
// a matching bank-credit SMS has actually arrived (and for how much).
router.post("/verify", async (req, res) => {
  const utrNumber = String(req.body?.utrNumber || "").trim();
  const amount = req.body?.amount !== undefined ? Number(req.body.amount) : null;
  if (!utrNumber) return res.status(400).json({ error: "utrNumber is required" });

  const utrNorm = normalizeUtr(utrNumber);
  const rows = await prisma.bankSms.findMany({
    where: { utrNumber: { not: null } },
    select: { utrNumber: true, amount: true, receivedAt: true },
    orderBy: { receivedAt: "desc" },
    take: 5000
  });
  const hit = rows.find((r) => normalizeUtr(r.utrNumber) === utrNorm);

  if (!hit) return res.json({ verified: false, reason: "not_found" });
  if (amount !== null && Number.isFinite(amount) && Number(hit.amount) !== amount) {
    return res.json({ verified: false, reason: "amount_mismatch", smsAmount: hit.amount });
  }
  res.json({ verified: true, amount: hit.amount, receivedAt: hit.receivedAt });
});

// Admin: browse captured SMS records (mainly for debugging the regex parsing
// and confirming the webhook is actually receiving data).
router.get("/", requireAuth, requireRole("super_admin"), async (req, res) => {
  const rows = await prisma.bankSms.findMany({ orderBy: { receivedAt: "desc" }, take: 200 });
  res.json({ rows: withMongoIds(rows) });
});

module.exports = router;
