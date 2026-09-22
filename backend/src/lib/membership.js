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

module.exports = { nextExpiryDate, syncExpiredMemberships };
