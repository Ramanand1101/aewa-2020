// One-time backfill: give every currently-active member (whose validUntil
// was never set, since this field went unused until now) an expiry on the
// current membership cycle's 30 November cutoff — see src/lib/membership.js
// for why it's a fixed calendar date, not a year from joining.
const { PrismaClient } = require("@prisma/client");
const { nextExpiryDate } = require("../src/lib/membership");

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.user.updateMany({
    where: { status: "active", validUntil: null },
    data: { validUntil: nextExpiryDate() }
  });
  console.log(`Backfilled validUntil on ${result.count} active member(s) → ${nextExpiryDate().toDateString()}`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
