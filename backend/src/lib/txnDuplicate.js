const prisma = require("../prisma");

// Shared "has this payment transaction ID already been used?" check for
// registration, donation/vyawastha/campaign payments, and the live
// "is this ID available" probe the UI debounces while typing.
//
// A screenshot's OCR usually turns up more than one plausible ID (the real
// UPI/bank transaction ID, the UTR, the sender's phone number) — the client
// shows all of them and lets the payer confirm one, but keeps the rest as
// `candidates`. Both the chosen ID and its candidates get checked here, and
// BOTH get stored against the row it's attached to (paymentTransactionId /
// transactionId plus their *Candidates array). That closes the loophole
// where someone resubmits the same screenshot but types in a different one
// of those candidate numbers as "the" transaction ID — it still collides
// with whatever got stored as a candidate on the earlier submission.
function normalizeTokens(txn, candidates) {
  const all = [txn, ...(Array.isArray(candidates) ? candidates : [])].map((t) => String(t || "").trim()).filter(Boolean);
  return Array.from(new Set(all));
}

// AEWA's own UPI ID shows on every receipt ("UPI ID: agricu9984@…"), and
// OCR used to pick its first half up as the transaction ID. That's never a
// transaction ID — nor is anything with an "@" in it — so it is ignored by
// the duplicate check (or one wrong registration would block everyone
// after it) and refused as a submitted transaction ID.
async function payeeUpiTokens() {
  const { getPaymentConfig } = require("./singletons");
  const upi = String((await getPaymentConfig())?.upiId || "").trim().toLowerCase();
  return upi ? [upi, upi.split("@")[0]] : [];
}

async function isPayeeUpiId(txn) {
  const t = String(txn || "").trim().toLowerCase();
  return Boolean(t) && (t.includes("@") || (await payeeUpiTokens()).includes(t));
}

const NOT_A_TXN_MESSAGE =
  "यह UPI ID है, ट्रांजेक्शन आईडी नहीं — कृपया रसीद पर लिखी ट्रांजेक्शन / UTR / Ref नंबर डालें। (That's a UPI ID, not a transaction ID — please enter the transaction / UTR / Ref number from the receipt.)";

const PURPOSE_LABEL_HI = {
  registration: "रजिस्ट्रेशन",
  donation: "दान",
  vyawastha: "व्यवस्था शुल्क",
  campaign: "अभियान दान",
  legacy: "पुराने भुगतान"
};
const PURPOSE_LABEL_EN = {
  registration: "a registration",
  donation: "a donation",
  vyawastha: "a Vyawastha Shulk payment",
  campaign: "a campaign donation",
  legacy: "an earlier payment"
};

// Where this transaction ID (or one of its candidates) is already on file —
// no personal info (name/email/phone), just purpose + when, since this is
// reachable from public, unauthenticated endpoints (txn-available, guest
// donation). Returns null if it's free to use.
async function findTxnUsage(txn, candidates = []) {
  const payee = await payeeUpiTokens();
  const tokens = normalizeTokens(txn, candidates).filter((t) => !t.includes("@") && !payee.includes(t.toLowerCase()));
  if (tokens.length === 0) return null;

  const [onUser, onPayment] = await Promise.all([
    prisma.user.findFirst({
      where: {
        OR: [{ paymentTransactionId: { in: tokens, mode: "insensitive" } }, { paymentTransactionIdCandidates: { hasSome: tokens } }]
      },
      select: { createdAt: true }
    }),
    prisma.payment.findFirst({
      where: {
        OR: [{ transactionId: { in: tokens, mode: "insensitive" } }, { transactionIdCandidates: { hasSome: tokens } }]
      },
      select: { purpose: true, createdAt: true, campaign: { select: { title: true } } },
      orderBy: { createdAt: "asc" }
    })
  ]);

  // A registration's own secondary Payment row (purpose: "registration")
  // can legitimately exist alongside the matching User row — prefer
  // whichever is earlier so the date shown is the original use, not a
  // same-moment duplicate of it.
  if (onUser && (!onPayment || onUser.createdAt <= onPayment.createdAt)) {
    return { purpose: "registration", createdAt: onUser.createdAt, campaignTitle: null };
  }
  if (onPayment) {
    return { purpose: onPayment.purpose, createdAt: onPayment.createdAt, campaignTitle: onPayment.campaign?.title || null };
  }
  return null;
}

function formatTxnUsageMessage(usage) {
  if (!usage) return null;
  const dateHi = usage.createdAt ? new Date(usage.createdAt).toLocaleDateString("hi-IN", { day: "2-digit", month: "short", year: "numeric" }) : null;
  const dateEn = usage.createdAt ? new Date(usage.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : null;
  const hi = usage.campaignTitle
    ? `अभियान "${usage.campaignTitle}" के दान`
    : PURPOSE_LABEL_HI[usage.purpose] || PURPOSE_LABEL_HI.legacy;
  const en = usage.campaignTitle ? `a donation to the "${usage.campaignTitle}" campaign` : PURPOSE_LABEL_EN[usage.purpose] || PURPOSE_LABEL_EN.legacy;
  return (
    `यह ट्रांजेक्शन आईडी पहले ही ${hi}${dateHi ? ` (${dateHi})` : ""} के लिए इस्तेमाल हो चुकी है। ` +
    `(This transaction ID was already used for ${en}${dateEn ? ` on ${dateEn}` : ""}.)`
  );
}

async function isTxnTaken(txn, candidates = []) {
  return Boolean(await findTxnUsage(txn, candidates));
}

module.exports = { isTxnTaken, findTxnUsage, formatTxnUsageMessage, normalizeTokens, isPayeeUpiId, NOT_A_TXN_MESSAGE };
