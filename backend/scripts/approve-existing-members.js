/**
 * One-time grandfather: mark every member who registered before the
 * admin-approval gate as `active`, so they aren't locked out of the dashboard.
 *
 *   node scripts/approve-existing-members.js
 *
 * Only flips accounts that are currently "pending" (a fresh, never-reviewed
 * state). "suspended"/"rejected" accounts are left untouched. Idempotent —
 * safe to run more than once. New registrations still start as "pending".
 */
require("dotenv").config();
const prisma = require("../src/prisma");

async function main() {
  const pending = await prisma.user.count({ where: { status: "pending" } });
  console.log(`Pending members found: ${pending}`);

  const { count } = await prisma.user.updateMany({
    where: { status: "pending" },
    data: { status: "active" }
  });

  console.log(`Approved ${count} member(s) → status: "active".`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
