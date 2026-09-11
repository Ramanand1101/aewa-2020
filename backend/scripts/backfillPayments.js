/**
 * One-time backfill: copy whatever is currently sitting in User.payment*
 * (screenshotUrl/transactionId/amount/ocrVerified) into a Payment row per
 * user, tagged purpose: "legacy" — its true purpose (registration? a later
 * donation/vyawastha upload that overwrote registration's own proof?) can't
 * be known for certain, since donation/vyawastha used to write those exact
 * same columns (see schema.prisma's comment on the Payment model). This just
 * makes sure whatever is there today isn't the ONLY copy going forward.
 *
 * User.payment* itself is left untouched — it keeps being read everywhere
 * (admin detail view, etc.) exactly as before. Idempotent: skips a user who
 * already has a "legacy" Payment row.
 *
 *   node scripts/backfillPayments.js
 */
require("dotenv").config();
const prisma = require("../src/prisma");

async function main() {
  const users = await prisma.user.findMany({
    where: {
      OR: [
        { paymentScreenshotUrl: { not: null } },
        { paymentTransactionId: { not: null } },
        { paymentAmount: { not: null } }
      ]
    },
    select: {
      id: true,
      membershipId: true,
      paymentScreenshotUrl: true,
      paymentTransactionId: true,
      paymentAmount: true,
      paymentOcrVerified: true,
      paymentBankVerified: true,
      updatedAt: true
    }
  });

  console.log(`Found ${users.length} user(s) with existing payment data.`);

  let created = 0;
  let skipped = 0;

  for (const u of users) {
    const existing = await prisma.payment.findFirst({ where: { userId: u.id, purpose: "legacy" } });
    if (existing) {
      skipped++;
      continue;
    }

    await prisma.payment.create({
      data: {
        userId: u.id,
        purpose: "legacy",
        screenshotUrl: u.paymentScreenshotUrl,
        transactionId: u.paymentTransactionId,
        amount: u.paymentAmount,
        ocrVerified: u.paymentOcrVerified,
        bankVerified: u.paymentBankVerified,
        notes:
          "Backfilled from User.payment* columns before the Payment table existed — true purpose (registration vs. a later donation/vyawastha upload that may have overwritten registration's own proof) is unknown.",
        createdAt: u.updatedAt
      }
    });
    created++;
    console.log(`  + ${u.membershipId || u.id}: legacy Payment row created`);
  }

  console.log(`\nDone. Created ${created}, skipped ${skipped} (already backfilled).`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
