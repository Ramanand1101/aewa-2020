const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { passwordFingerprint } = require("../middleware/auth");
const { PRODUCTION_FRONTEND } = require("../config/cors");

// "Forgot password" links.
//
// Signed with a key derived from JWT_SECRET but distinct from it (same idea
// as registrationReview.js), so a reset link can never pass as a login token
// or the reverse. The token carries the account's current password
// fingerprint: once the password is reset — through this link or any other
// way — the fingerprint changes and the link stops working, so each link
// works once.
const RESET_TTL = "30m";

function resetKey() {
  return crypto.createHash("sha256").update(`${process.env.JWT_SECRET}:password-reset`).digest();
}

function signResetToken(user) {
  return jwt.sign({ sub: user.id, pv: passwordFingerprint(user.passwordHash) }, resetKey(), { expiresIn: RESET_TTL, audience: "password-reset" });
}

function verifyResetToken(token) {
  try {
    return jwt.verify(String(token || ""), resetKey(), { audience: "password-reset" });
  } catch {
    return null;
  }
}

// Built from configuration only — never from the request's Host header,
// which a client controls.
function resetUrl(user) {
  const front = String(process.env.FRONTEND_URL || PRODUCTION_FRONTEND).replace(/\/+$/, "");
  return `${front}/reset-password?token=${encodeURIComponent(signResetToken(user))}`;
}

module.exports = { signResetToken, verifyResetToken, resetUrl };
