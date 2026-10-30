// Membership runs on a fixed annual cycle, not one year from the joining
// date — every member's cover ends 30 November regardless of when they
// joined or last renewed, and renewal opens 1 December for the next cycle.
// (Matches the rule already published on the site — vyawastha/niyamawali
// pages — just now actually enforced in code instead of only in copy.)
function nextExpiryDate(from = new Date()) {
  const year = from.getFullYear();
  const nov30 = new Date(year, 10, 30, 23, 59, 59, 999);
  return from <= nov30 ? nov30 : new Date(year + 1, 10, 30, 23, 59, 59, 999);
}

// A new registration's cover. Launch-season rule: everyone who registers
// before the 2026 cycle ends is covered to 30 November 2027 instead of
// getting only the few weeks left in 2026. From December 2026 the normal
// cycle gives the same date, so this floor then has no effect.
const FIRST_REGISTRATION_EXPIRY = new Date(2027, 10, 30, 23, 59, 59, 999);

function registrationExpiryDate(from = new Date()) {
  const next = nextExpiryDate(from);
  return next < FIRST_REGISTRATION_EXPIRY ? FIRST_REGISTRATION_EXPIRY : next;
}

// Self-healing sweep instead of a cron job (nothing schedules jobs in this
// deployment) — called at the top of the handful of routes that read
// member status, so any member whose cover lapsed gets moved to "pending"
// the next time anyone (the member logging in, or an admin listing users)
// touches the data. Only downgrades members who were actually active; a
// member already pending/suspended for another reason is untouched.
async function syncExpiredMemberships(prisma) {
  await prisma.user.updateMany({
    where: { status: "active", validUntil: { lt: new Date() } },
    data: { status: "pending" }
  });
}

// Who may submit a vyawastha renewal: an approved member — currently active,
// or "pending" only because their cover ran out (validUntil in the past).
// A brand-new signup is also "pending" but with a future validUntil, and
// must wait for admin approval instead; suspended accounts can't renew.
function isRenewalEligible(user, now = new Date()) {
  if (!user) return false;
  if (user.status === "active") return true;
  return user.status === "pending" && Boolean(user.validUntil) && user.validUntil < now;
}

// The configured annual vyawastha fee for a category (0 if none is set).
async function vyawasthaFeeFor(userType) {
  const { getPaymentConfig } = require("./singletons");
  const cfg = await getPaymentConfig();
  return Number(cfg?.vyawasthaFees?.[userType]) || 0;
}

// The configured joining (registration) fee for a category (0 if none is set).
async function joiningFeeFor(userType) {
  const { getPaymentConfig } = require("./singletons");
  const cfg = await getPaymentConfig();
  return Number(cfg?.joiningFees?.[userType]) || 0;
}

// Sanity ceiling for any single payment amount a member/guest reports —
// the same ₹10,00,000 bound the client-side OCR already treats as the
// largest plausible amount. Anything above is a typo or a phone/UTR number.
const MAX_PAYMENT_AMOUNT = 1000000;

module.exports = {
  nextExpiryDate,
  registrationExpiryDate,
  syncExpiredMemberships,
  isRenewalEligible,
  vyawasthaFeeFor,
  joiningFeeFor,
  MAX_PAYMENT_AMOUNT
};
