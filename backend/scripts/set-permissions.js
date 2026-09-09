/**
 * Grant / replace an admin's section permissions.
 *
 *   node scripts/set-permissions.js <email-or-phone> members,sahyog,kanyadan
 *   node scripts/set-permissions.js <email-or-phone> all
 *   node scripts/set-permissions.js <email-or-phone> none
 *
 * Valid keys: members, users-list, sahyog, sahyog-list, kanyadan, messages,
 *             gallery, payments, newsletter, locations
 */
require("dotenv").config();
const prisma = require("../src/prisma");

const ALL = [
  "members", "users-list", "sahyog", "sahyog-list", "kanyadan",
  "messages", "gallery", "payments", "newsletter", "locations"
];

async function main() {
  const [identifier, list] = process.argv.slice(2);
  if (!identifier || !list) {
    console.error("Usage: node scripts/set-permissions.js <email-or-phone> <comma-list | all | none>");
    process.exit(1);
  }
  let perms;
  if (list === "all") perms = [...ALL];
  else if (list === "none") perms = [];
  else {
    perms = list.split(",").map((s) => s.trim()).filter(Boolean);
    const bad = perms.filter((p) => !ALL.includes(p));
    if (bad.length) {
      console.error(`Unknown permission key(s): ${bad.join(", ")}\nValid: ${ALL.join(", ")}`);
      process.exit(1);
    }
  }

  const user = await prisma.user.findFirst({
    where: { OR: [{ email: identifier }, { phone: identifier }] },
    select: { id: true, name: true, role: true, email: true }
  });
  if (!user) {
    console.error(`No user found for "${identifier}".`);
    process.exit(1);
  }

  await prisma.user.update({ where: { id: user.id }, data: { permissions: perms } });
  console.log(`${user.name} (${user.email}, ${user.role}) → permissions: [${perms.join(", ") || "—"}]`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
