const prisma = require("../prisma");
const { isRenewalEligible, vyawasthaFeeFor } = require("./membership");

// Rules shared by the screenshot flow (routes/payments.routes.js) and online
// payment (routes/gateway.routes.js).

function purposeLabel(purpose, campaign) {
  if (purpose === "campaign") return `Campaign: ${campaign.title}`;
  if (purpose === "vyawastha") return "Vyawastha Shulk Renewal";
  return "Donation";
}

// A vyawastha (renewal) payment is accepted only from someone who has been
// an approved member (active, or lapsed after their cover ended), only for at
// least the configured fee, and — while lapsed — only once until that one is
// verified. Returns { status, error } when refused, else { member, fee }.
async function vyawasthaCheck(userId, amount) {
  const member = await prisma.user.findUnique({
    where: { id: userId },
    select: { status: true, validUntil: true, userType: true }
  });
  if (!member) return { status: 401, error: "Unauthorized" };
  if (!isRenewalEligible(member)) {
    return {
      status: 403,
      error: "आपकी सदस्यता अभी स्वीकृत नहीं है — नवीनीकरण केवल स्वीकृत सदस्य कर सकते हैं। (Renewal is only open to approved members.)"
    };
  }
  const fee = await vyawasthaFeeFor(member.userType);
  const paid = amount === undefined ? fee : Number(amount);
  if (!Number.isFinite(paid) || paid <= 0 || paid < fee) {
    return {
      status: 400,
      error: `राशि निर्धारित व्यवस्था शुल्क ₹${fee} से कम है। (Amount is below the vyawastha fee of ₹${fee}.)`
    };
  }
  if (member.status !== "active") {
    const open = await prisma.payment.findFirst({
      where: { userId, purpose: "vyawastha", bankVerified: false, createdAt: { gt: member.validUntil } },
      select: { id: true }
    });
    if (open) {
      return {
        status: 409,
        error: "आपका नवीनीकरण पहले ही जमा है और सत्यापन की प्रतीक्षा में है। (Your renewal is already submitted and awaiting verification.)"
      };
    }
  }
  return { member, fee };
}

// The old way to pay — scan AEWA's QR, upload a screenshot + transaction ID
// for an admin/bank-SMS check — is closed: every payment now goes through
// Cashfree (routes/gateway.routes.js). These routes refuse new submissions
// unless LEGACY_QR_PAYMENTS=true is set (kept only as an emergency switch,
// and for the old flows' tests). Payments already on file are untouched.
const QR_CLOSED =
  "QR/स्क्रीनशॉट से भुगतान अब बंद है — कृपया वेबसाइट पर ऑनलाइन भुगतान करें। " +
  "(Paying by QR + screenshot is closed — please pay online on the website.)";

function legacyQrPaymentsOpen() {
  return process.env.LEGACY_QR_PAYMENTS === "true";
}

function requireLegacyQrPayments(_req, res, next) {
  if (!legacyQrPaymentsOpen()) return res.status(410).json({ error: QR_CLOSED });
  next();
}

module.exports = { purposeLabel, vyawasthaCheck, legacyQrPaymentsOpen, requireLegacyQrPayments, QR_CLOSED };
