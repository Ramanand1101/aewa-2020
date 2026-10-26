// Membership IDs look like AEWA-B-1002: per-category numbering, starting at
// 1000, at least 4 digits. The next number is one above the highest already
// issued in that category — not a row count, which shrinks when a member is
// deleted and then re-issues an ID that's still taken. Two registrations
// racing for the same number are settled by the unique index on
// User.membershipId: the loser just retries with the next one
// (see isMembershipIdConflict + the register route).
const FIRST_NUMBER = 1000;

async function nextMembershipId(prisma, userType) {
  const prefix = `AEWA-${userType}-`;
  const rows = await prisma.user.findMany({
    where: { membershipId: { startsWith: prefix } },
    select: { membershipId: true }
  });
  let max = FIRST_NUMBER - 1;
  for (const { membershipId } of rows) {
    const n = Number.parseInt(String(membershipId).slice(prefix.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

// Prisma's unique-constraint error, specifically on membershipId (and not,
// say, a duplicate email — that's a real conflict to report, not retry).
function isMembershipIdConflict(err) {
  return err?.code === "P2002" && String(err.meta?.target || "").includes("membershipId");
}

module.exports = { nextMembershipId, isMembershipIdConflict };
