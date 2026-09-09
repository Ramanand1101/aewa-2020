/**
 * Reset one user's password by email or phone.
 *
 *   node scripts/reset-password.js <email-or-phone> <new-password>
 *
 * Prints the account it matched. New password must be at least 6 chars.
 */
require("dotenv").config();
const bcrypt = require("bcryptjs");
const prisma = require("../src/prisma");

async function main() {
  const [identifier, newPassword] = process.argv.slice(2);
  if (!identifier || !newPassword) {
    console.error("Usage: node scripts/reset-password.js <email-or-phone> <new-password>");
    process.exit(1);
  }
  if (String(newPassword).length < 6) {
    console.error("Password must be at least 6 characters.");
    process.exit(1);
  }

  const user = await prisma.user.findFirst({
    where: { OR: [{ email: identifier }, { phone: identifier }] },
    select: { id: true, name: true, email: true, phone: true, role: true }
  });
  if (!user) {
    console.error(`No user found for "${identifier}".`);
    process.exit(1);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) }
  });

  console.log(`Password reset for ${user.name} (${user.email} / ${user.phone}, ${user.role}).`);
  console.log(`New password: ${newPassword}`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
