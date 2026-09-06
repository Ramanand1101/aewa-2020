// Regex parsing for Indian bank credit-SMS templates (SBI, HDFC, ICICI,
// Paytm Payments Bank and most others follow these same shapes closely
// enough that one set of patterns covers them).

const UTR_LABELED = /(?:UPI\s*(?:txn\s*)?(?:ref(?:erence)?\.?\s*)?(?:no\.?|number|id)?|RRN|UTR)[\s:.\-]*([A-Za-z0-9]{9,22})/i;
// SBI-style: "...thru UPI/CR/123456789012/JOHN DOE..."
const UTR_SLASH = /UPI\/(?:CR|DR)?\/?(\d{9,22})/i;
// Fallback: a bare 12-digit run — UPI RRNs are almost always exactly 12 digits.
const UTR_BARE12 = /\b(\d{12})\b/;

const AMOUNT_RE = /(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;

const CREDIT_RE = /\b(credited|credit|received)\b/i;
const DEBIT_RE = /\b(debited|debit|withdrawn|spent|purchase|payment\s+of)\b/i;

// Soft sanity check only — sender IDs in a forwarded JSON payload aren't
// cryptographically verifiable, so this never substitutes for the webhook
// secret. It just filters out obviously-unrelated SMS (OTPs, promos, etc.)
// before they're treated as payment data.
const KNOWN_BANK_SENDER = /(SBIINB|SBIUPI|SBIPSG|HDFCBK|ICICIB|ICICIT|AXISBK|PAYTM|PYTMBK|PNBSMS|CANBNK|UNIONB|KOTAKB|IDFCFB|YESBNK|BOIIND|CBIBNK|INDBNK|BOBIBK)/i;

function extractUtr(text) {
  const m = UTR_LABELED.exec(text) || UTR_SLASH.exec(text) || UTR_BARE12.exec(text);
  return m ? m[1] : null;
}

function extractAmount(text) {
  const m = AMOUNT_RE.exec(text);
  if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function isCreditSms(text) {
  return CREDIT_RE.test(text) && !DEBIT_RE.test(text);
}

function isKnownBankSender(sender) {
  return KNOWN_BANK_SENDER.test(sender || "");
}

/** Uppercase + strip everything but letters/digits, so "123-456 789012" and
 * "123456789012" compare equal regardless of formatting differences. */
function normalizeUtr(s) {
  return String(s || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

module.exports = { extractUtr, extractAmount, isCreditSms, isKnownBankSender, normalizeUtr };
