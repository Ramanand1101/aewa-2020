/**
 * Permanently delete one user by email or phone. Prints the record first.
 *
 *   node scripts/delete-user.js <email-or-phone>
 */
require("dotenv").config();
const prisma = require("../src/prisma");

async function main() {
  const identifier = process.argv[2];
  if (!identifier) {
    console.error("Usage: node scripts/delete-user.js <email-or-phone>");
    process.exit(1);
  }

  const user = await prisma.user.findFirst({
    where: { OR: [{ email: identifier }, { phone: identifier }] }
  });
  if (!user) {
    console.error(`No user found for "${identifier}".`);
    process.exit(1);
  }

  // Payment rows are the financial record — never deleted with a user (same
  // rule as DELETE /api/users/:id). Suspend such a member instead.
  const payments = await prisma.payment.count({ where: { userId: user.id } });
  if (payments) {
    console.error(`Refusing: ${payments} payment record(s) are linked to this user. Suspend the account instead.`);
    await prisma.$disconnect();
    process.exit(1);
  }

  console.log(`Deleting: ${user.name} (${user.email} / ${user.phone}), role=${user.role}, membershipId=${user.membershipId}`);
  await prisma.user.delete({ where: { id: user.id } });
  console.log("Deleted.");
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
