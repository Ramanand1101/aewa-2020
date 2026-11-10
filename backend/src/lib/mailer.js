const nodemailer = require("nodemailer");
const { buildReceiptPdfBuffer } = require("./receiptPdf");

// Gmail SMTP via an App Password (GMAIL_USER/GMAIL_APP_PASSWORD in .env) —
// not a regular account password; generate one at
// https://myaccount.google.com/apppasswords. Lazily built so a missing
// config doesn't crash the server, just silently skips sending.
let transporter;
function getTransporter() {
  if (transporter !== undefined) return transporter;
  const { GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) return (transporter = null);
  const smtp = nodemailer.createTransport({ service: "gmail", auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });
  // Every email also gets a plain-text copy of its HTML: HTML-only mail is
  // one of the things spam filters count against a sender.
  transporter = {
    sendMail: (opts) => smtp.sendMail(opts.html && !opts.text ? { ...opts, text: htmlToText(opts.html) } : opts),
    verify: () => smtp.verify()
  };
  return transporter;
}

// Readable plain text from our own email HTML: table rows as "Key: Value",
// links as "label: URL", paragraphs/line breaks kept.
function htmlToText(html) {
  return String(html)
    .replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<img[^>]*>/gi, "")
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => {
      const text = label.replace(/<[^>]+>/g, "").trim();
      return text && text !== href ? `${text}: ${href}` : href;
    })
    .replace(/<\/td>\s*<td[^>]*>/gi, ": ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<(p|div|tr|h[1-6]|table)(\s[^>]*)?>/gi, "\n")
    .replace(/<\/(p|div|tr|h[1-6]|li|table)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Where "new registration" / "new contact message" / "OCR mismatch" alerts
// go — defaults to the sending account's own inbox so this works with zero
// extra config; set ADMIN_NOTIFY_EMAIL to point them somewhere else.
function adminInbox() {
  return process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER;
}

const fmtINR = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function wrap(bodyHtml) {
  return `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#20392b">${bodyHtml}<p style="margin-top:24px;color:#999;font-size:12px">Agriculture Employee Association (AEWA)</p></div>`;
}

function kvTable(rows) {
  return `<table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:14px">${rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 0;color:#777">${escapeHtml(k)}</td><td style="padding:6px 0;font-weight:bold;text-align:right">${escapeHtml(v)}</td></tr>`
    )
    .join("")}</table>`;
}

function button(href, label, color) {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;margin:4px 6px 4px 0;padding:10px 18px;border-radius:8px;background:${color};color:#fff;text-decoration:none;font-weight:bold;font-size:14px">${escapeHtml(label)}</a>`;
}

// Shown inside a new member's registration receipt: nothing is active yet.
const REGISTRATION_PENDING_NOTE = `
  <div style="margin-top:18px;padding:12px 14px;border-radius:8px;background:#fdf6ec;border:1px solid #f0d9b5;color:#5a4a2a;font-size:14px">
    <b>स्वीकृति लंबित / Approval pending</b><br>
    आपका पंजीकरण प्राप्त हो गया है। टीम द्वारा भुगतान की जाँच और स्वीकृति के बाद आपकी सदस्यता सक्रिय होगी — इसकी सूचना आपको ईमेल से मिलेगी।<br>
    Your registration has been received. Your membership becomes active once the team has checked your payment and approved it — we'll email you when that happens.
  </div>`;

// New registration -> the admin inbox: the member's details, their payment
// proof, and one-click ways to act on it. The Approve/Reject buttons open a
// confirmation page (reviewUrl) — they never change anything on a plain GET,
// so a mail scanner previewing the link can't approve anyone.
async function sendNewRegistrationAdminEmail({ rows, screenshotUrl, approveUrl, rejectUrl, panelUrl }) {
  const t = getTransporter();
  const to = adminInbox();
  if (!to || !t) return;
  const screenshot = screenshotUrl
    ? `<p style="margin-top:18px;font-weight:bold">Payment proof</p>
       <a href="${escapeHtml(screenshotUrl)}"><img src="${escapeHtml(screenshotUrl)}" alt="Payment screenshot" style="max-width:100%;max-height:420px;border:1px solid #ddd;border-radius:6px"></a>`
    : ""; // paid online (Cashfree): no screenshot, the rows say so
  const actions = [
    approveUrl && button(approveUrl, "✓ Approve", "#3f7d2a"),
    rejectUrl && button(rejectUrl, "✕ Reject", "#b3261e"),
    panelUrl && button(panelUrl, "Open in admin panel", "#20392b")
  ]
    .filter(Boolean)
    .join("");
  await t.sendMail({
    from: `"AEWA" <${process.env.GMAIL_USER}>`,
    to,
    subject: `[AEWA] New registration — ${rows.find(([k]) => k === "Name")?.[1] || ""} (approval needed)`,
    html: wrap(`
      <h2 style="margin:0 0 8px">New registration</h2>
      <p style="color:#444">A new member has registered with payment proof and is waiting for approval.</p>
      ${kvTable(rows)}
      ${screenshot}
      <div style="margin-top:20px">${actions}</div>
      ${
        approveUrl
          ? `<p style="margin-top:10px;color:#888;font-size:12px">Approve/Reject open a confirmation page — nothing changes until you confirm there. These links work once and expire in 7 days; don't forward this email.</p>`
          : ""
      }
    `)
  });
}

// A pending registration that was turned down.
async function sendRegistrationRejectedEmail({ to, name, reason }) {
  const t = getTransporter();
  if (!to || !t) return;
  await t.sendMail({
    from: `"AEWA" <${process.env.GMAIL_USER}>`,
    to,
    subject: `पंजीकरण अस्वीकृत / Registration not approved`,
    html: wrap(`
      <h2 style="margin:0 0 8px">नमस्ते, ${escapeHtml(name)}</h2>
      <p style="color:#444">खेद है, आपका पंजीकरण स्वीकृत नहीं किया जा सका। अधिक जानकारी के लिए अपनी मंडल (Divisional) टीम से संपर्क करें।<br>
      We're sorry — your registration could not be approved. Please contact your divisional team for details.</p>
      ${reason ? `<p style="margin-top:12px;padding:10px 12px;background:#f6f6f6;border-radius:6px;color:#444;font-size:14px"><b>Reason:</b> ${escapeHtml(reason)}</p>` : ""}
    `)
  });
}

// Fire-and-forget from every caller's point of view — routes should .catch()
// these rather than await-and-fail the request on an email hiccup.

// A payment/registration receipt, PDF attached — `label` is what the money
// was for ("Registration — Category A", "Donation", "Vyawastha Shulk
// Renewal", "Campaign: <title>", ...).
// Who to ask for help — shown in member emails. Divisional team, not
// district: district-level teams are no longer used.
const HELP_LINE = `<p style="margin-top:16px;color:#555;font-size:13px">किसी भी समस्या के लिए अपनी मंडल (Divisional) टीम से संपर्क करें।<br>
  For any problem, please contact your divisional team.</p>`;

// "30 नवंबर 2027" / "30 November 2027" — in UTC like everywhere else the
// cover date is shown, so 30 Nov 23:59 UTC never reads as 1 December.
function validityLine(validUntil) {
  if (!validUntil) return "";
  const d = new Date(validUntil);
  const hi = d.toLocaleDateString("hi-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const en = d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `<p style="margin-top:16px;padding:10px 14px;border-radius:8px;background:#eef6f0;color:#20392b;font-size:14px">
    <b>आपकी सदस्यता ${escapeHtml(hi)} तक वैध रहेगी।</b><br>
    Your membership will be valid until ${escapeHtml(en)}.</p>`;
}

async function sendReceiptEmail({ to, name, amount, label, transactionId, srNo, noteHtml, validUntil }) {
  const t = getTransporter();
  if (!to || !t) {
    if (!t) console.warn("[Mailer] GMAIL_USER/GMAIL_APP_PASSWORD not configured — skipping receipt email to", to);
    return;
  }
  const pdfBuffer = await buildReceiptPdfBuffer({
    srNo,
    name,
    amount,
    label,
    transactionId,
    date: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  });
  await t.sendMail({
    from: `"AEWA" <${process.env.GMAIL_USER}>`,
    to,
    subject: `रसीद / Receipt — ${label}`,
    attachments: srNo ? [{ filename: `AEWA-Receipt-${srNo}.pdf`, content: pdfBuffer, contentType: "application/pdf" }] : [],
    html: wrap(`
      <h2 style="margin:0 0 8px">धन्यवाद, ${escapeHtml(name)}!</h2>
      <p style="color:#444">आपका भुगतान सफलतापूर्वक प्राप्त हुआ है। / Your payment was received successfully.</p>
      ${kvTable([
        ["Receipt No.", srNo ? `#${srNo}` : "—"],
        ["For", label],
        ["Amount", fmtINR(amount)],
        ["Transaction ID", transactionId || "—"]
      ])}
      ${validityLine(validUntil)}
      ${noteHtml || ""}
      ${HELP_LINE}
      <p style="margin-top:16px;color:#666;font-size:13px">A PDF copy of this receipt is attached.</p>
    `)
  });
}

// Follow-up confirmation once the bank's own credit SMS has matched this
// transaction (see bankSms.routes.js) — stronger than the OCR check at
// submit time, sent as a short note, no PDF (the receipt itself already
// went out at submit).
async function sendPaymentVerifiedEmail({ to, name, amount, label, transactionId }) {
  const t = getTransporter();
  if (!to || !t) return;
  await t.sendMail({
    from: `"AEWA" <${process.env.GMAIL_USER}>`,
    to,
    subject: `भुगतान सत्यापित / Payment Verified — ${label}`,
    html: wrap(`
      <h2 style="margin:0 0 8px">नमस्ते, ${escapeHtml(name)}</h2>
      <p style="color:#444">बैंक से मिली पुष्टि के आधार पर आपका भुगतान सत्यापित कर दिया गया है। / Your payment has been verified against our bank statement.</p>
      ${kvTable([
        ["For", label],
        ["Amount", fmtINR(amount)],
        ["Transaction ID", transactionId || "—"]
      ])}
    `)
  });
}

// Sent once a pending member is approved to active — their first email from
// us after registration's own receipt.
async function sendWelcomeEmail({ to, name, membershipId, validUntil }) {
  const t = getTransporter();
  if (!to || !t) return;
  await t.sendMail({
    from: `"AEWA" <${process.env.GMAIL_USER}>`,
    to,
    subject: `स्वागत है / Welcome to AEWA`,
    html: wrap(`
      <h2 style="margin:0 0 8px">स्वागत है, ${escapeHtml(name)}!</h2>
      <p style="color:#444">आपकी सदस्यता स्वीकृत कर दी गई है। / Your membership has been approved and is now active.</p>
      ${kvTable([["Membership ID", membershipId || "—"]])}
      ${validityLine(validUntil)}
      ${HELP_LINE}
    `)
  });
}

// "Forgot password" -> the account's own email: a one-time link to set a new
// password.
async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const t = getTransporter();
  if (!to || !t) return;
  await t.sendMail({
    from: `"AEWA" <${process.env.GMAIL_USER}>`,
    to,
    subject: `पासवर्ड रीसेट / Reset your AEWA password`,
    html: wrap(`
      <h2 style="margin:0 0 8px">नमस्ते, ${escapeHtml(name)}</h2>
      <p style="color:#444">नया पासवर्ड रखने के लिए नीचे दिए बटन पर क्लिक करें। यह लिंक 30 मिनट तक और केवल एक बार काम करेगा।<br>
      Click the button below to set a new password. The link works once, for 30 minutes.</p>
      <p style="margin-top:16px">${button(resetUrl, "नया पासवर्ड रखें / Set new password", "#2f6b3f")}</p>
      <p style="margin-top:16px;color:#777;font-size:13px">अगर आपने यह अनुरोध नहीं किया, तो इस ईमेल को अनदेखा करें — आपका पासवर्ड नहीं बदलेगा।<br>
      If you didn't ask for this, ignore this email — your password stays the same.</p>
    `)
  });
}

// Kanyadan / Sahyog case status change -> the applicant (looked up by
// membershipId since neither scheme stores an email of its own).
async function sendStatusUpdateEmail({ to, name, schemeLabel, status, remarks }) {
  const t = getTransporter();
  if (!to || !t) return;
  await t.sendMail({
    from: `"AEWA" <${process.env.GMAIL_USER}>`,
    to,
    subject: `${schemeLabel} अपडेट / Update — ${status}`,
    html: wrap(`
      <h2 style="margin:0 0 8px">नमस्ते, ${escapeHtml(name)}</h2>
      <p style="color:#444">आपके ${escapeHtml(schemeLabel)} आवेदन की स्थिति बदल गई है। / Your ${escapeHtml(schemeLabel)} application's status has changed.</p>
      ${kvTable([["Status", status]])}
      ${remarks ? `<p style="margin-top:12px;color:#555;font-size:13px">${escapeHtml(remarks)}</p>` : ""}
    `)
  });
}

// Generic internal notification — new registration, new contact message, an
// OCR mismatch worth a human look. `rows` is [[label, value], ...].
async function sendAdminAlertEmail({ subject, intro, rows }) {
  const t = getTransporter();
  const to = adminInbox();
  if (!to || !t) return;
  await t.sendMail({
    from: `"AEWA" <${process.env.GMAIL_USER}>`,
    to,
    subject: `[AEWA] ${subject}`,
    html: wrap(`
      <h2 style="margin:0 0 8px">${escapeHtml(subject)}</h2>
      ${intro ? `<p style="color:#444">${escapeHtml(intro)}</p>` : ""}
      ${kvTable(rows || [])}
    `)
  });
}

module.exports = {
  htmlToText,
  sendReceiptEmail,
  sendPaymentVerifiedEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendStatusUpdateEmail,
  sendAdminAlertEmail,
  sendNewRegistrationAdminEmail,
  sendRegistrationRejectedEmail,
  REGISTRATION_PENDING_NOTE
};
