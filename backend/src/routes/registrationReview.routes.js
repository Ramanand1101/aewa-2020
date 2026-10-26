const express = require("express");
const prisma = require("../prisma");
const { verifyReviewToken, isUndecidedRegistration, decideRegistration } = require("../lib/registrationReview");

// The page behind the Approve/Reject buttons in the "new registration" admin
// email. GET only shows the registration and a confirm button — mail
// scanners open links on their own, so nothing is decided on a GET; the
// decision is the POST from that page's form.
const router = express.Router();

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = (n) => (n == null ? "—" : "₹" + Number(n).toLocaleString("en-IN"));

function page(res, status, title, body) {
  // Own CSP for this one HTML page: no scripts at all, the screenshot from
  // Supabase Storage, inline styles, and the form posting back here.
  res
    .status(status)
    .set({
      "Content-Security-Policy":
        "default-src 'none'; img-src https://*.supabase.co data:; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer"
    })
    .type("html")
    .send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)} — AEWA</title></head>
<body style="margin:0;background:#f6f4ee;font-family:Arial,sans-serif;color:#20392b">
<div style="max-width:560px;margin:24px auto;padding:20px 22px;background:#fff;border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,.06)">
<p style="margin:0 0 4px;font-size:12px;letter-spacing:.08em;color:#84af50;font-weight:bold">AEWA · REGISTRATION REVIEW</p>
${body}</div></body></html>`);
}

const notice = (res, status, title, text) => page(res, status, title, `<h1 style="font-size:20px;margin:6px 0 10px">${esc(title)}</h1><p style="color:#555">${esc(text)}</p>`);

async function loadForToken(req, res) {
  const claim = verifyReviewToken(req.params.token);
  if (!claim) {
    notice(res, 410, "Link expired or invalid", "This review link has expired or isn't valid. Please review the registration from the admin panel.");
    return null;
  }
  const user = await prisma.user.findUnique({ where: { id: claim.sub }, include: { postingDistrict: { select: { name: true } } } });
  if (!user || user.membershipId !== claim.mid) {
    notice(res, 404, "Registration not found", "This registration no longer exists.");
    return null;
  }
  if (!isUndecidedRegistration(user)) {
    notice(res, 409, "Already decided", `This registration is already ${user.status === "active" ? "approved" : user.status}. Nothing was changed.`);
    return null;
  }
  return user;
}

router.get("/:token", async (req, res, next) => {
  try {
    const user = await loadForToken(req, res);
    if (!user) return;
    const action = req.query.action === "reject" ? "reject" : "approve";
    const rows = [
      ["Name", user.name],
      ["Membership ID", user.membershipId],
      ["Category", user.userType],
      ["Phone", user.phone],
      ["Email", user.email],
      ["State", user.state],
      ["Head Quarter", user.headQuarter],
      ["District", user.postingDistrict?.name],
      ["Designation", user.designation],
      ["Company", user.companyName],
      ["Amount paid", inr(user.paymentAmount)],
      ["Transaction ID", user.paymentTransactionId],
      ["Bank verified", user.paymentBankVerified ? "Yes" : "No"],
      ["Registered", user.createdAt ? new Date(user.createdAt).toLocaleString("en-IN") : "—"]
    ];
    const table = rows
      .map(([k, v]) => `<tr><td style="padding:5px 0;color:#777">${esc(k)}</td><td style="padding:5px 0;font-weight:bold;text-align:right">${esc(v || "—")}</td></tr>`)
      .join("");
    const shot = user.paymentScreenshotUrl
      ? `<a href="${esc(user.paymentScreenshotUrl)}" target="_blank" rel="noopener"><img src="${esc(user.paymentScreenshotUrl)}" alt="Payment screenshot" style="margin-top:12px;max-width:100%;max-height:420px;border:1px solid #ddd;border-radius:8px"></a>`
      : `<p style="color:#a33">No payment screenshot.</p>`;
    const approve = action === "approve";
    page(
      res,
      200,
      approve ? "Approve registration" : "Reject registration",
      `<h1 style="font-size:20px;margin:6px 0 4px">${approve ? "Approve" : "Reject"} this registration?</h1>
<p style="color:#666;margin:0 0 10px">Check the payment proof before confirming.</p>
<table style="width:100%;border-collapse:collapse;font-size:14px">${table}</table>
${shot}
<form method="post" style="margin-top:18px">
  <input type="hidden" name="action" value="${approve ? "approve" : "reject"}">
  ${
    approve
      ? ""
      : `<label style="display:block;font-size:14px;color:#555;margin-bottom:6px">Reason (sent to the member, optional)</label>
  <textarea name="reason" maxlength="500" rows="3" style="width:100%;box-sizing:border-box;border:1px solid #ccc;border-radius:8px;padding:8px;font:inherit"></textarea>`
  }
  <button type="submit" style="margin-top:12px;width:100%;padding:12px;border:0;border-radius:10px;font-size:16px;font-weight:bold;color:#fff;background:${approve ? "#3f7d2a" : "#b3261e"};cursor:pointer">
    ${approve ? "✓ Confirm approval" : "✕ Confirm rejection"}
  </button>
</form>
<p style="margin-top:12px;font-size:13px"><a href="?action=${approve ? "reject" : "approve"}" style="color:#666">${approve ? "Reject instead" : "Approve instead"}</a></p>`
    );
  } catch (err) {
    next(err);
  }
});

router.post("/:token", express.urlencoded({ extended: false, limit: "4kb" }), async (req, res, next) => {
  try {
    const user = await loadForToken(req, res);
    if (!user) return;
    const action = req.body?.action;
    if (action !== "approve" && action !== "reject") return notice(res, 400, "Nothing changed", "Unknown action.");
    const updated = await decideRegistration(user.id, action, req.body?.reason);
    if (!updated) return notice(res, 409, "Already decided", "This registration was decided in the meantime. Nothing was changed.");
    notice(
      res,
      200,
      action === "approve" ? "Registration approved" : "Registration rejected",
      action === "approve"
        ? `${updated.name} (${updated.membershipId}) is now an active member and has been emailed.`
        : `${updated.name} (${updated.membershipId}) was not approved and has been emailed.`
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;
