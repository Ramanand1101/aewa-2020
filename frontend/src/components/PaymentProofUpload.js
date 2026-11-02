"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import { getTranslation } from "@/lib/translations";

function alnum(s) {
  return (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

// Look for a UPI transaction/reference ID in the raw OCR text: prefer values
// sitting right after a recognisable label (works across GPay/PhonePe/Paytm/
// BHIM wording), then fall back to any bare 9-16 digit run — UPI ref numbers/
// UTRs are typically 12 digits. Never the part of a UPI ID before its "@":
// "UPI ID: agricu9984@barodampay" is the payee's address (AEWA's own, on
// every receipt), not a transaction ID — taking it blocked every later
// registration as a duplicate.
function extractTransactionIdCandidates(text) {
  const found = [];
  const seen = new Set();
  const add = (v) => {
    const clean = (v || "").trim().replace(/^[:#-]+/, "").trim();
    if (clean.length >= 6 && !seen.has(clean)) {
      seen.add(clean);
      found.push(clean);
    }
  };

  const labelPattern =
    /(?:UPI\s*(?:transaction\s*)?(?:ref(?:erence)?\.?\s*)?(?:id|no\.?)|Transaction\s*ID|Txn\s*ID|UTR(?:\s*No\.?)?|Reference\s*(?:No\.?|Number))[:\s#-]*([A-Za-z0-9]{6,25})(?![A-Za-z0-9])(?!\s*@)/gi;
  let m;
  while ((m = labelPattern.exec(text))) add(m[1]);

  // Paytm prints the reference in groups — "Ref No: 3180 1393 9008".
  const groupedPattern = /(?:Ref(?:erence)?\.?\s*(?:No|Number|ID)\.?|UTR(?:\s*No\.?)?)[:\s#-]*(\d{2,16}(?: \d{2,6}){1,5})\b/gi;
  while ((m = groupedPattern.exec(text))) {
    const joined = m[1].replace(/ /g, "");
    if (joined.length >= 9 && joined.length <= 16) add(joined);
  }

  const barePattern = /\b\d{9,16}\b(?!\s*@)/g;
  while ((m = barePattern.exec(text))) add(m[0]);

  return found;
}

// Look for a paid amount in the raw OCR text: prefer values sitting right
// after a currency symbol or an "Amount"/"Paid" label (works across GPay/
// PhonePe/Paytm/BHIM wording). Ignores amounts that are implausibly large
// (e.g. a phone number or UTR digit run the currency regex mis-grabbed).
// A captured number token can mix "," and "." as group separators — Tesseract
// routinely misreads the comma in a thousands amount like "2,099" as a
// period, which would otherwise look like a 3-digit decimal tail and get
// silently dropped. Only treat a trailing group as paise (decimal) when it's
// exactly 2 digits long and there's more than one group; anything else
// (3-digit groups, Indian 2-digit lakh/crore groups followed by a further
// group, or no separator at all) is kept as part of the integer rupee amount.
function normalizeAmountToken(raw) {
  const groups = String(raw)
    .replace(/\s+/g, "")
    .split(/[.,]/)
    .filter((g) => g.length > 0);
  if (groups.length === 0) return NaN;
  const last = groups[groups.length - 1];
  const isDecimalTail = groups.length > 1 && last.length === 2;
  const intGroups = isDecimalTail ? groups.slice(0, -1) : groups;
  return parseInt(intGroups.join(""), 10);
}

// One amount token. Tesseract often puts a stray space around the thousands
// separator ("2, 099", "2 ,099") or reads the comma as a plain space
// ("2 099"); a bare `\d[\d,.]*` stops at that space and turns ₹2,099 into ₹2.
// So a separator may carry a space on either side, and a lone space is
// accepted as a separator only before an exact 3-digit group. Spaces only,
// never newlines, so two numbers on separate lines are never glued together.
const AMOUNT_TOKEN = String.raw`\d+(?: ?[,.] ?\d+| \d{3}(?![\d,.]))*`;

// What a mangled ₹ glyph most often comes out as in Tesseract's output.
const RUPEE_NOISE = "[127%zZ<€FX]";

// The category fee written with any (or no) separator/space between its
// digits and no other digit touching either end — e.g. 2099 matches "2,099",
// "2, 099", "2.099" and "2 099", but not the "2099" buried inside a UTR.
function containsAmount(text, amount, allowRupeeNoise = true) {
  const digits = String(amount || "").replace(/\D/g, "");
  if (!digits) return false;
  const body = digits.split("").join("[ ,.]{0,2}");
  // An optional 2-digit paise tail ("2,099.00") still counts as the fee.
  // `(?:^|[^\d,.])` rather than a lookbehind: iOS Safari before 16.4 throws
  // on lookbehind regexes, and this runs on every render.
  // Tesseract very often reads the ₹ glyph as a "2" or "1" (or "%", "z",
  // "F"…) stuck to the amount — "₹2,099" comes out as "22,099" — so one such
  // character is allowed between the boundary and the digits.
  return new RegExp(`(?:^|[^\\d,.])${allowRupeeNoise ? `${RUPEE_NOISE}?` : ""}${body}(?:[.,]\\d{2})?(?![\\d]|[,.]\\d)`).test(text);
}

// The amount written out in words — Paytm prints "Rupees Six Thousand Only"
// under the big figure. Plain letters read far more reliably than the ₹
// glyph (Paytm's "₹6,000" OCRs as "26,000"), so when present this is the
// amount. Indian numbering: lakh/crore, "and" allowed. null if absent or
// any word isn't a number word.
const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
};
const SCALE_WORDS = { thousand: 1000, lakh: 100000, lakhs: 100000, lac: 100000, crore: 10000000, crores: 10000000 };

const isAmountWord = (w) => w === "and" || w === "hundred" || w in NUMBER_WORDS || w in SCALE_WORDS;

function amountInWords(text) {
  const words = (s) => s.toLowerCase().split(/[\s-]+/).filter(Boolean);
  // "Rupees Six Thousand Only" — every word between must be a number word.
  const after = /(?:Rupees|Rs\.?|INR)\s+([A-Za-z][A-Za-z\s-]{2,80}?)\s+Only\b/i.exec(text || "");
  if (after) return wordsToAmount(words(after[1]));
  // "One Rupees" (another Paytm layout) — the number words just before it,
  // on the same line.
  const before = /((?:[A-Za-z]+[ \t-]+){1,10})Rupees?\b/i.exec(text || "");
  if (!before) return null;
  const list = words(before[1]);
  let start = list.length;
  while (start > 0 && isAmountWord(list[start - 1])) start--;
  return start < list.length ? wordsToAmount(list.slice(start)) : null;
}

function wordsToAmount(list) {
  let total = 0;
  let current = 0;
  let any = false;
  for (const word of list) {
    if (word === "and") continue;
    if (word in NUMBER_WORDS) current += NUMBER_WORDS[word];
    else if (word === "hundred") current = (current || 1) * 100;
    else if (word in SCALE_WORDS) {
      total += (current || 1) * SCALE_WORDS[word];
      current = 0;
    } else return null;
    any = true;
  }
  const amount = total + current;
  return any && amount >= 1 && amount < 1000000 ? amount : null;
}

function extractAmountCandidates(text, expectedAmount) {
  const found = [];
  const seen = new Set();
  // Single digits found loosely (no ₹ or label in front) are skipped: a lone
  // digit there is almost always a fragment of a split amount (the "2" of
  // "2,099") — auto-filling and locking it is worse than leaving the field
  // for the payer to type.
  // A figure right after ₹ or an "Amount" label is a real amount even when
  // small (a ₹1 test payment), so those pass min = 1.
  const add = (raw, min = 10) => {
    const num = normalizeAmountToken(raw);
    if (num >= min && num < 1000000 && !seen.has(num)) {
      seen.add(num);
      found.push(num);
    }
  };

  // Checked first so the category fee always wins when the screenshot shows
  // it, however OCR spaced or punctuated the digits.
  if (expectedAmount && containsAmount(text, expectedAmount)) add(String(expectedAmount), 1);

  // Spelled out in words beats any figure the OCR may have mangled. (Not
  // through add(): a fee can genuinely be under ₹10, and words are no
  // fragment.)
  const words = amountInWords(text);
  if (words != null && !seen.has(words)) {
    seen.add(words);
    found.push(words);
  }

  const currencyPattern = new RegExp(`(?:₹|Rs\\.?|INR|[%€¥]) ?(${AMOUNT_TOKEN})`, "gi");
  let m;
  while ((m = currencyPattern.exec(text))) add(m[1], 1);

  const labelPattern = new RegExp(`(?:Amount(?:\\s*Paid)?|Paid|Total)[: ]*₹? ?(${AMOUNT_TOKEN})`, "gi");
  while ((m = labelPattern.exec(text))) add(m[1], 1);

  // Phone-camera OCR very often mangles the ₹ glyph into noise or drops it
  // entirely, so the two patterns above can miss a real amount like
  // "Paid to Sunil Kumar Paan Shop ₹20". Fall back to scanning near common
  // receipt phrasing (works across GPay/PhonePe/Paytm) for the first digit
  // run after the keyword, symbol or not.
  const contextPattern = new RegExp(
    `(?:Paid\\s*to|Debited\\s*from|Credited\\s*to|You\\s*paid|You\\s*received|Sent\\s*to|Received\\s*from)\\b[\\s\\S]{0,40}?(${AMOUNT_TOKEN})(?=\\s|$)`,
    "gi"
  );
  while ((m = contextPattern.exec(text))) add(m[1]);

  // Last resort: every UPI app (GPay, PhonePe, Paytm, BHIM) leads with the
  // amount as its own big, standalone line before any other text — so if
  // the ₹ glyph got mangled badly enough that none of the patterns above
  // matched (common; Tesseract's default English model reads ₹ poorly even
  // on a clean screenshot), take the first line if it's essentially just a
  // number with a bit of symbol noise around it.
  // Not always literally the first line — a status bar, "Payment
  // successful" banner or app name can come before it — so look through the
  // first few non-empty lines.
  if (found.length === 0) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 8);
    for (const line of lines) {
      const solo = line.match(/^[^\d]{0,3}(\d[\d,. ]{0,9})[^\d]{0,3}$/);
      // a clock like "10:42" or a bare year isn't an amount
      if (solo && !/\d:\d/.test(line)) {
        add(solo[1]);
        if (found.length) break;
      }
    }
  }

  return found;
}

// Every UPI app shows the paid amount as the biggest text on the receipt,
// so the tallest OCR line that is essentially just a number (with a bit of
// ₹/symbol noise) is the amount — a much stronger signal than regexes over
// the flattened text when the ₹ glyph gets mangled or the wording differs.
// It also has to be clearly bigger than the receipt's ordinary text: when
// OCR misses the big figure entirely, the tallest number-only line left is
// something like the "6592" of "Axis Bank - 6592", not an amount.
function tallestAmountLine(blocks) {
  const lines = [];
  for (const block of blocks || []) for (const para of block.paragraphs || []) lines.push(...(para.lines || []));
  const heights = lines.map((l) => l.bbox.y1 - l.bbox.y0).sort((a, b) => a - b);
  const median = heights.length ? heights[Math.floor(heights.length / 2)] : 0;
  let best = null;
  for (const line of lines) {
    const txt = (line.text || "").trim();
    if (/\d:\d/.test(txt)) continue; // a clock, not an amount
    const solo = txt.match(/^[^\d]{0,4}(\d[\d,. ]{0,10})[^\d]{0,4}$/);
    if (!solo) continue;
    const num = normalizeAmountToken(solo[1]);
    if (!(num >= 10 && num < 1000000)) continue;
    const h = line.bbox.y1 - line.bbox.y0;
    if (h < median * 1.5) continue;
    if (!best || h > best.h) best = { h, num, raw: solo[1] };
  }
  return best;
}

// The big amount line with a mangled ₹ read as a leading digit ("12,099", or
// — on a small test payment — "21" for "₹1") — if the receipt also shows the
// amount without that digit elsewhere (the "Debited from … " row most apps
// have), that one is the real amount.
function bigAmount(blocks, text) {
  // The amount in words (Paytm) settles it outright.
  const words = amountInWords(text);
  if (words != null) return words;
  const best = tallestAmountLine(blocks);
  if (!best) return null;
  const digits = best.raw.replace(/\D/g, "");
  if (digits.length > 1) {
    const stripped = Number(digits.slice(1));
    if (stripped >= 1 && containsAmount(text, stripped, false)) return stripped;
  }
  return best.num;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

// OCR on a phone screenshot commonly flips look-alike characters (0/O, 1/I/l,
// 5/S, 8/B). Instead of requiring an exact substring match, slide a
// needle-sized window across the extracted text and accept the best match if
// it's within a small edit-distance budget.
function fuzzyIncludes(haystack, needle, maxDistRatio = 0.2) {
  if (!needle) return false;
  const n = needle.length;
  const budget = Math.max(1, Math.ceil(n * maxDistRatio));
  if (haystack.length <= n) {
    return levenshtein(haystack, needle) <= budget;
  }
  for (let len = Math.max(1, n - 2); len <= n + 2; len++) {
    for (let i = 0; i + len <= haystack.length; i++) {
      if (levenshtein(haystack.substr(i, len), needle) <= budget) return true;
    }
  }
  return false;
}

// Was this payment made to AEWA at all? The screenshot must show AEWA's UPI
// ID (e.g. agricu9984@barodampay), its masked form, or the start of its
// payee name — apps cut long names short ("AGRICULTURE EMPLOYEE..."), so the
// first two words are enough. Without a payee configured there's nothing to
// compare against.
function payeeMatches(ocrText, cfg) {
  const upi = alnum(cfg?.upiId);
  const name = alnum(
    String(cfg?.upiPayeeName || cfg?.accountHolder || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .join(" ")
  );
  if (!upi && !name) return true;
  const hay = alnum(ocrText);
  return Boolean(
    (upi && fuzzyIncludes(hay, upi)) || maskedUpiMatches(ocrText, cfg?.upiId) || (name.length >= 8 && fuzzyIncludes(hay, name))
  );
}

// GPay and Paytm hide most of the payee's UPI ID — "••••9984@barodampay" —
// and some receipts cut or garble the part after the "@", or drop it. So
// the last 4 characters before the "@" (9984) are enough when they clearly
// are the end of a UPI ID: right after the mask dots/stars, or right before
// an "@". A bare 9984 elsewhere (inside a UTR, say) doesn't count.
function maskedUpiMatches(ocrText, upiId) {
  const local = String(upiId || "").toLowerCase().split("@")[0];
  const tail = local.replace(/[^a-z0-9]/g, "").slice(-4);
  if (tail.length < 4) return false;
  const afterMask = new RegExp(`[•*+·.…xX]{2,}[:\\s]*${tail}(?![0-9])`, "i");
  const beforeAt = new RegExp(`(?:^|[^0-9])${tail}\\s*@`, "i");
  return afterMask.test(ocrText || "") || beforeAt.test(ocrText || "");
}

// Upscale + grayscale the image before handing it to Tesseract — screenshots
// straight off a phone are often small/low-contrast, and this measurably
// improves digit recognition.
function preprocessForOcr(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width < 1200 ? 1200 / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        let sum = 0;
        let lo = 255;
        let hi = 0;
        for (let i = 0; i < d.length; i += 4) {
          const gray = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
          d[i] = gray;
          sum += gray;
          if (gray < lo) lo = gray;
          if (gray > hi) hi = gray;
        }
        // Tesseract wants dark text on a light page: a dark-mode receipt
        // (light text on black, common in GPay/PhonePe) reads badly unless
        // inverted. Also stretch the contrast so grey-on-grey text (the
        // faded amount/ID lines some apps use) gets full black/white range.
        const invert = sum / (d.length / 4) < 128;
        const range = Math.max(1, hi - lo);
        for (let i = 0; i < d.length; i += 4) {
          let v = ((d[i] - lo) * 255) / range;
          if (invert) v = 255 - v;
          d[i] = d[i + 1] = d[i + 2] = v;
        }
        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Payment screenshot + transaction ID capture for the registration form.
 * Runs OCR on the screenshot in-browser (tesseract.js) as a soft check that
 * the entered transaction ID and the expected fee amount both appear in the
 * image — never blocks submission, just flags mismatches for admin review.
 */
export default function PaymentProofUpload({
  userType,
  expectedAmount: expectedAmountProp,
  transactionId,
  onTransactionIdChange,
  onScreenshotUploaded,
  onOcrVerifiedChange,
  onDuplicateChange,
  onAmountTooLowChange,
  // Every ID-shaped number OCR found on the screenshot (not just the one
  // confirmed into the field above) — the caller sends this along with the
  // submission so the backend can block a later resubmission that types in
  // a different one of these same numbers to dodge the duplicate check.
  onIdCandidatesChange,
  paidAmount,
  onPaidAmountChange,
  // Pins this instance to one language regardless of the site-wide toggle
  // (the Register page renders entirely in English) — omit to follow
  // useLanguage() as normal (donate page, dashboard payment flows).
  langOverride
}) {
  const { t: tCtx } = useLanguage();
  const t = langOverride ? (key) => getTranslation(key, langOverride) : tCtx;
  const [cfg, setCfg] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null); // uploading | uploaded | error
  const [ocrStatus, setOcrStatus] = useState("idle"); // idle | reading | done | error
  const [ocrText, setOcrText] = useState("");
  const [idCandidates, setIdCandidates] = useState([]);
  const [amountCandidates, setAmountCandidates] = useState([]);
  const [autoFilledAmount, setAutoFilledAmount] = useState(null);
  const [amountLocked, setAmountLocked] = useState(false);
  const [showIdPopup, setShowIdPopup] = useState(false);
  const [txnCheck, setTxnCheck] = useState("idle"); // idle | checking | available | taken
  const [txnTakenReason, setTxnTakenReason] = useState("");
  const [bankVerify, setBankVerify] = useState({ status: "idle" }); // idle | checking | verified | not_found | mismatch | error

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => setCfg(null));
  }, []);

  // Debounced duplicate check — a transaction ID can only be used once.
  useEffect(() => {
    const txn = (transactionId || "").trim();
    if (txn.length < 6) {
      setTxnCheck("idle");
      onDuplicateChange?.(false);
      return;
    }
    setTxnCheck("checking");
    const h = setTimeout(() => {
      apiFetch(`/api/auth/txn-available?txnId=${encodeURIComponent(txn)}`)
        .then((d) => {
          const taken = !d.available;
          setTxnCheck(taken ? "taken" : "available");
          setTxnTakenReason(taken ? d.reason || "" : "");
          onDuplicateChange?.(taken);
        })
        .catch(() => {
          setTxnCheck("idle");
          onDuplicateChange?.(false);
        });
    }, 500);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactionId]);

  const expectedAmount = expectedAmountProp ?? cfg?.joiningFees?.[userType];

  const amountEntered = Number(paidAmount) || 0;
  const amountMismatch = Boolean(expectedAmount) && amountEntered > 0 && amountEntered !== Number(expectedAmount);
  // Underpaying is blocked at submit — paying more than the category fee
  // (e.g. rounding up, an extra contribution) is fine and not flagged.
  const amountTooLow = Boolean(expectedAmount) && amountEntered > 0 && amountEntered < Number(expectedAmount);

  useEffect(() => {
    onAmountTooLowChange?.(amountTooLow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amountTooLow]);

  // Stale once the payer edits the ID/amount after a check — force a re-check.
  useEffect(() => {
    setBankVerify({ status: "idle" });
  }, [transactionId, paidAmount]);

  useEffect(() => {
    onIdCandidatesChange?.(idCandidates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idCandidates]);

  async function verifyWithBank() {
    const txn = (transactionId || "").trim();
    if (!txn) return;
    setBankVerify({ status: "checking" });
    try {
      const d = await apiFetch("/api/bank-sms/verify", {
        method: "POST",
        body: JSON.stringify({ utrNumber: txn, amount: paidAmount ? Number(paidAmount) : undefined })
      });
      if (d.verified) setBankVerify({ status: "verified", amount: d.amount });
      else if (d.reason === "amount_mismatch") setBankVerify({ status: "mismatch", smsAmount: d.smsAmount });
      else setBankVerify({ status: "not_found" });
    } catch {
      setBankVerify({ status: "error" });
    }
  }

  const idMatch = Boolean(transactionId) && Boolean(ocrText) && fuzzyIncludes(alnum(ocrText), alnum(transactionId));
  // The fee as a figure, or spelled out in words (Paytm) when the figure's
  // ₹ glyph got mangled.
  const amountMatch =
    Boolean(expectedAmount) && Boolean(ocrText) && (containsAmount(ocrText, expectedAmount) || amountInWords(ocrText) === Number(expectedAmount));
  // Paid to someone else = not verified, however well the ID and amount match.
  const payeeMatch = Boolean(ocrText) && payeeMatches(ocrText, cfg);
  const ocrVerified = ocrStatus === "done" && idMatch && amountMatch && payeeMatch;

  useEffect(() => {
    onOcrVerifiedChange?.(ocrVerified);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ocrVerified]);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setOcrStatus("idle");
    setOcrText("");
    setIdCandidates([]);
    setAmountCandidates([]);
    setAutoFilledAmount(null);
    setAmountLocked(false);
    setShowIdPopup(false);
    setUploadStatus("uploading");
    let didUpload = false;

    try {
      const fileDataUrl = await fileToDataUrl(file);
      setPreview(fileDataUrl);

      const uploaded = await apiFetch("/api/upload/payment-screenshot", {
        method: "POST",
        body: JSON.stringify({ fileDataUrl })
      });
      didUpload = true;
      onScreenshotUploaded?.(uploaded.url);
      setUploadStatus("uploaded");

      setOcrStatus("reading");
      const [{ createWorker }, ocrSource] = await Promise.all([
        import("tesseract.js"),
        preprocessForOcr(fileDataUrl)
      ]);
      // A worker (not the one-shot recognize()) so the line layout comes
      // back too — tallestAmountLine() needs each line's height.
      const worker = await createWorker("eng");
      let data;
      try {
        ({ data } = await worker.recognize(ocrSource, {}, { text: true, blocks: true }));
      } finally {
        worker.terminate();
      }
      const text = data.text || "";
      setOcrText(text);
      setOcrStatus("done");
      const candidates = extractTransactionIdCandidates(text);
      setIdCandidates(candidates);
      // Fill the ID straight in — the first candidate is the one sitting
      // after a "Transaction ID"/"UTR" label when there is one. The payer can
      // still pick a different one via "View ID detected".
      if (candidates.length > 0) onTransactionIdChange(candidates[0]);

      const amounts = extractAmountCandidates(text, expectedAmount);
      const big = bigAmount(data.blocks, text);
      if (big != null && !amounts.includes(big)) amounts.push(big);
      setAmountCandidates(amounts);
      if (amounts.length > 0) {
        // Prefer a candidate matching this category's expected fee (most
        // likely the real one, not a stray number on the screenshot); then
        // the biggest number on the receipt; then the first amount found
        // near a currency symbol.
        const best = amounts.find((a) => a === Number(expectedAmount)) ?? big ?? amounts[0];
        setAutoFilledAmount(best);
        // Lock to whatever the screenshot shows — this is the anti-tamper
        // gate. A member can still unlock to fix a genuine OCR misread, but
        // any edited value is flagged (ocrVerified stays false) and warned.
        setAmountLocked(true);
        onPaidAmountChange?.(String(best));
      }
    } catch (err) {
      console.error(err);
      if (!didUpload) setUploadStatus("error");
      setOcrStatus("error");
    }
  }

  return (
    <div className="space-y-3 border border-ink/15 bg-white p-4">
      <div>
        <label className="label">{t("register.paymentScreenshot")}</label>
        <label className="btn-outline inline-block cursor-pointer text-sm">
          {t("register.chooseFile")}
          <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
        </label>
        {uploadStatus === "uploading" && <p className="mt-1 text-xs text-ink/50">{t("register.uploading")}</p>}
        {uploadStatus === "error" && <p className="mt-1 text-xs text-red-600">{t("register.uploadError")}</p>}
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Payment screenshot preview" className="mt-2 max-h-40 border border-ink/10" />
        )}
      </div>

      <div>
        <label className="label">{t("register.transactionId")}</label>
        <input
          required
          className={`input ${txnCheck === "taken" ? "border-red-500" : ""}`}
          value={transactionId}
          onChange={(e) => onTransactionIdChange(e.target.value)}
        />
        {txnCheck === "checking" && <p className="mt-1 text-xs text-ink/50">{t("register.txnChecking")}</p>}
        {txnCheck === "taken" && (
          <p className="mt-1 text-xs font-semibold text-red-600">{txnTakenReason || t("register.txnDuplicate")}</p>
        )}
        {txnCheck === "available" && (
          <p className="mt-1 text-xs font-semibold text-green">{t("register.txnAvailable")}</p>
        )}
      </div>

      <div>
        <label className="label">{t("register.paidAmount")}</label>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            {amountLocked && (
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40"
                aria-hidden="true"
              >
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 118 0v3" />
              </svg>
            )}
            <input
              required
              readOnly={amountLocked}
              type="text"
              inputMode="numeric"
              pattern="\d*"
              placeholder="0"
              className={`input ${amountLocked ? "cursor-not-allowed !bg-ink/5 !pl-10 text-ink/70" : ""} ${
                amountTooLow ? "border-red-500" : amountMismatch ? "border-rust" : ""
              }`}
              value={paidAmount ?? ""}
              onChange={(e) => onPaidAmountChange(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          {amountLocked && (
            <button
              type="button"
              onClick={() => setAmountLocked(false)}
              className="round-full shrink-0 border border-saffron bg-saffron/10 px-3 py-2 text-xs font-bold text-saffron transition hover:bg-saffron hover:text-white"
            >
              {t("register.amountEditUnlock")}
            </button>
          )}
        </div>
        {amountTooLow ? (
          <p className="mt-1 text-xs font-semibold text-red-600">
            {t("register.paidAmountTooLow").replace("{amt}", Number(expectedAmount).toLocaleString("en-IN"))}
          </p>
        ) : expectedAmount ? (
          <p className={`mt-1 text-xs ${amountMismatch ? "font-semibold text-saffron" : "text-ink/50"}`}>
            {t("register.paidAmountHint").replace("{amt}", Number(expectedAmount).toLocaleString("en-IN"))}
          </p>
        ) : null}
        {ocrStatus === "done" && amountCandidates.length > 0 && autoFilledAmount != null && (
          amountLocked || String(paidAmount ?? "") === String(autoFilledAmount) ? (
            <p className="mt-1 text-xs font-semibold text-green">
              {t("register.amountAutoFilled").replace("{amt}", Number(autoFilledAmount).toLocaleString("en-IN"))}
            </p>
          ) : (
            <p className="mt-1 text-xs font-semibold text-red-600">
              {t("register.amountEditedWarning").replace("{amt}", Number(autoFilledAmount).toLocaleString("en-IN"))}
            </p>
          )
        )}
        {ocrStatus === "done" && amountCandidates.length === 0 && (
          <p className="mt-1 text-xs text-ink/50">{t("register.amountNotFound")}</p>
        )}
      </div>

      <div>
        <button
          type="button"
          onClick={verifyWithBank}
          disabled={!transactionId?.trim() || bankVerify.status === "checking"}
          className="btn-outline inline-flex items-center gap-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          {bankVerify.status === "checking" && (
            <span className="round-full h-3.5 w-3.5 animate-spin border-2 border-ink/30 border-t-navy" aria-hidden="true" />
          )}
          {bankVerify.status === "checking" ? t("register.bankVerifyChecking") : t("register.bankVerifyBtn")}
        </button>

        {bankVerify.status === "verified" && (
          <p className="mt-2 text-sm font-bold text-green">{t("register.bankVerifySuccess")}</p>
        )}
        {bankVerify.status === "mismatch" && (
          <p className="mt-2 text-sm font-bold text-saffron">
            {t("register.bankVerifyMismatch").replace("{amt}", Number(bankVerify.smsAmount).toLocaleString("en-IN"))}
          </p>
        )}
        {bankVerify.status === "not_found" && (
          <p className="mt-2 text-xs text-ink/50">{t("register.bankVerifyNotFound")}</p>
        )}
        {bankVerify.status === "error" && <p className="mt-2 text-xs text-ink/50">{t("register.bankVerifyError")}</p>}
      </div>

      {ocrStatus === "reading" && <p className="text-xs text-ink/50">{t("register.ocrChecking")}</p>}
      {ocrStatus === "done" && !payeeMatch && (
        <p className="round-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {t("register.payeeMismatch").replace("{payee}", cfg?.upiPayeeName || cfg?.upiId || "AEWA")}
        </p>
      )}
      {ocrStatus === "done" && ocrVerified && (
        <p className="text-xs font-semibold text-green">{t("register.ocrMatched")}</p>
      )}
      {ocrStatus === "done" && !ocrVerified && idCandidates.length > 0 && !showIdPopup && (
        <button
          type="button"
          onClick={() => setShowIdPopup(true)}
          className="block text-left text-xs font-semibold text-saffron underline"
        >
          {t("register.ocrMismatchConfirm")}
        </button>
      )}
      {ocrStatus === "done" && !ocrVerified && idCandidates.length === 0 && (
        <p className="text-xs font-semibold text-saffron">{t("register.ocrMismatch")}</p>
      )}
      {ocrStatus === "error" && <p className="text-xs text-ink/50">{t("register.ocrError")}</p>}
      {ocrStatus === "done" && ocrVerified && idCandidates.length > 0 && !showIdPopup && (
        <button type="button" onClick={() => setShowIdPopup(true)} className="text-xs font-semibold text-saffron underline">
          {t("register.ocrShowDetected")}
        </button>
      )}

      {showIdPopup && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/80 p-4"
          onClick={() => setShowIdPopup(false)}
        >
          <div className="w-full max-w-sm rounded-xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <p className="font-bold text-ink">{t("register.ocrDetectedTitle")}</p>
            <p className="mt-1 text-xs text-ink/60">{t("register.ocrDetectedHint")}</p>
            <div className="mt-3 space-y-2">
              {idCandidates.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    onTransactionIdChange(c);
                    setShowIdPopup(false);
                  }}
                  className={`block w-full border px-3 py-2 text-left font-mono text-sm ${
                    c === transactionId ? "border-saffron bg-saffron/10 font-semibold text-ink" : "border-ink/15 text-ink/80 hover:bg-navy/5"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setShowIdPopup(false)} className="btn-outline mt-4 w-full text-sm">
              {t("register.ocrEnterManually")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
