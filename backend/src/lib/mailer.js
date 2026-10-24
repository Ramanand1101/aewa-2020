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

const fmtINR = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Fire-and-forget from the route's point of view — callers should .catch()
// this rather than await-and-fail the request on an email hiccup.
async function sendDonationReceiptEmail({ to, name, amount, campaignTitle, transactionId, srNo }) {
  const t = getTransporter();
  if (!t) {
    console.warn("[Mailer] GMAIL_USER/GMAIL_APP_PASSWORD not configured — skipping receipt email to", to);
    return;
  }
  const pdfBuffer = await buildReceiptPdfBuffer({
    srNo,
    name,
    amount,
    campaignTitle,
    transactionId,
    date: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  });
  await t.sendMail({
    from: `"AEWA" <${process.env.GMAIL_USER}>`,
    to,
    subject: `दान रसीद / Donation Receipt — ${campaignTitle}`,
    attachments: [{ filename: `AEWA-Receipt-${srNo}.pdf`, content: pdfBuffer, contentType: "application/pdf" }],
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#20392b">
        <h2 style="margin:0 0 8px">धन्यवाद, ${escapeHtml(name)}!</h2>
        <p style="color:#444">आपका दान सफलतापूर्वक प्राप्त हुआ है। / Your donation was received successfully.</p>
        <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:14px">
          <tr><td style="padding:6px 0;color:#777">Receipt No.</td><td style="padding:6px 0;font-weight:bold;text-align:right">#${srNo}</td></tr>
          <tr><td style="padding:6px 0;color:#777">Campaign</td><td style="padding:6px 0;font-weight:bold;text-align:right">${escapeHtml(campaignTitle)}</td></tr>
          <tr><td style="padding:6px 0;color:#777">Amount</td><td style="padding:6px 0;font-weight:bold;text-align:right">${fmtINR(amount)}</td></tr>
          <tr><td style="padding:6px 0;color:#777">Transaction ID</td><td style="padding:6px 0;font-weight:bold;text-align:right">${escapeHtml(transactionId)}</td></tr>
        </table>
        <p style="margin-top:16px;color:#666;font-size:13px">A PDF copy of this receipt is attached.</p>
        <p style="margin-top:24px;color:#999;font-size:12px">Agriculture Employee Association (AEWA)</p>
      </div>
    `
  });
}

module.exports = { sendDonationReceiptEmail };
