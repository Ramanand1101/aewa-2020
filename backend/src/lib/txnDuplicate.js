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

async function isTxnTaken(txn, candidates = []) {
  const tokens = normalizeTokens(txn, candidates);
  if (tokens.length === 0) return false;
  const [onUser, onPayment] = await Promise.all([
    prisma.user.findFirst({
      where: {
        OR: [{ paymentTransactionId: { in: tokens, mode: "insensitive" } }, { paymentTransactionIdCandidates: { hasSome: tokens } }]
      },
      select: { id: true }
    }),
    prisma.payment.findFirst({
      where: {
        OR: [{ transactionId: { in: tokens, mode: "insensitive" } }, { transactionIdCandidates: { hasSome: tokens } }]
      },
      select: { id: true }
    })
  ]);
  return Boolean(onUser || onPayment);
}

module.exports = { isTxnTaken, normalizeTokens };
