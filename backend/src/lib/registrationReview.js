const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const prisma = require("../prisma");
const { sendWelcomeEmail, sendRegistrationRejectedEmail } = require("./mailer");
const { PRODUCTION_FRONTEND } = require("../config/cors");

// Approve/Reject links in the "new registration" admin email.
//
// Signed with a key derived from JWT_SECRET but distinct from it, so a review
// link can never pass as a login token (or the reverse). The link is a bearer
// capability for one pending registration: it expires, and once the
// registration has been decided — here or in the admin panel — it no longer
// does anything.
const REVIEW_TTL = "7d";

function reviewKey() {
  return crypto.createHash("sha256").update(`${process.env.JWT_SECRET}:registration-review`).digest();
}

function signReviewToken(user) {
  return jwt.sign({ sub: user.id, mid: user.membershipId }, reviewKey(), { expiresIn: REVIEW_TTL, audience: "registration-review" });
}

function verifyReviewToken(token) {
  try {
    return jwt.verify(String(token || ""), reviewKey(), { audience: "registration-review" });
  } catch {
    return null;
  }
}

// Links only go out when the API's public address is configured — never
// built from the request's Host header, which a client controls.
function reviewLinks(user) {
  const api = String(process.env.API_PUBLIC_URL || "").replace(/\/+$/, "");
  const front = String(process.env.FRONTEND_URL || PRODUCTION_FRONTEND).replace(/\/+$/, "");
  const panelUrl = `${front}/admin/members?status=pending&q=${encodeURIComponent(user.membershipId || "")}`;
  if (!api) return { panelUrl };
  const url = `${api}/api/registration-review/${signReviewToken(user)}`;
  return { approveUrl: `${url}?action=approve`, rejectUrl: `${url}?action=reject`, panelUrl };
}

// A brand-new registration still waiting for a decision — "pending" with a
// future cover date. (A lapsed member is also "pending", but with a past
// validUntil; that's a renewal, not a registration to approve here.)
function isUndecidedRegistration(user, now = new Date()) {
  return Boolean(user) && user.status === "pending" && (!user.validUntil || user.validUntil >= now);
}

// Approve -> active (+ welcome email); reject -> suspended (+ "not approved"
// email, with the optional reason). Returns the updated user, or null if the
// registration had already been decided.
async function decideRegistration(userId, action, reason) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!isUndecidedRegistration(user)) return null;
  const status = action === "approve" ? "active" : "suspended";
  const updated = await prisma.user.update({ where: { id: userId }, data: { status } });
  const mail =
    action === "approve"
      ? sendWelcomeEmail({ to: updated.email, name: updated.name, membershipId: updated.membershipId })
      : sendRegistrationRejectedEmail({ to: updated.email, name: updated.name, reason: reason ? String(reason).slice(0, 500) : "" });
  mail.catch((err) => console.error(`[Review] ${action} email failed:`, err));
  console.log(`[Review] registration ${updated.membershipId} ${action === "approve" ? "approved" : "rejected"} via email link`);
  return updated;
}

module.exports = { signReviewToken, verifyReviewToken, reviewLinks, isUndecidedRegistration, decideRegistration };
