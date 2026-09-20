/**
 * Set a user's posting district by name (also updates the headQuarter text
 * field to match, since it's a denormalized copy of the same district name —
 * see the "Head Quarter vs Posting District" discussion).
 *
 *   node scripts/set-posting-district.js <email-or-phone> <district-name> [state]
 *
 * state defaults to the user's current state.
 */
require("dotenv").config();
const prisma = require("../src/prisma");

async function main() {
  const [identifier, districtName, stateArg] = process.argv.slice(2);
  if (!identifier || !districtName) {
    console.error("Usage: node scripts/set-posting-district.js <email-or-phone> <district-name> [state]");
    process.exit(1);
  }

  const user = await prisma.user.findFirst({
    where: { OR: [{ email: identifier }, { phone: identifier }] },
    select: { id: true, name: true, email: true, phone: true, state: true, headQuarter: true }
  });
  if (!user) {
    console.error(`No user found for "${identifier}".`);
    process.exit(1);
  }

  const state = stateArg || user.state;
  const district = await prisma.district.findFirst({
    where: { name: { equals: districtName, mode: "insensitive" }, state }
  });
  if (!district) {
    console.error(`No district "${districtName}" found in state "${state}".`);
    process.exit(1);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { postingDistrictId: district.id, headQuarter: district.name }
  });

  console.log(`${user.name} (${user.email} / ${user.phone}): posting district -> ${district.name} (${district.state}), headQuarter -> ${district.name}`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
