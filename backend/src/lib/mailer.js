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
  transporter =
    GMAIL_USER && GMAIL_APP_PASSWORD
      ? nodemailer.createTransport({ service: "gmail", auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } })
      : null;
  return transporter;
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

// Fire-and-forget from every caller's point of view — routes should .catch()
// these rather than await-and-fail the request on an email hiccup.

// A payment/registration receipt, PDF attached — `label` is what the money
// was for ("Registration — Category A", "Donation", "Vyawastha Shulk
// Renewal", "Campaign: <title>", ...).
async function sendReceiptEmail({ to, name, amount, label, transactionId, srNo }) {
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
async function sendWelcomeEmail({ to, name, membershipId }) {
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

module.exports = { sendReceiptEmail, sendPaymentVerifiedEmail, sendWelcomeEmail, sendStatusUpdateEmail, sendAdminAlertEmail };
