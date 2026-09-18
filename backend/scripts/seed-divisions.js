/**
 * One-time (idempotent) setup for the division tier, across every state in
 * STATE_DIVISIONS:
 *   1. Stamps District.division on every district from the map.
 *   2. Migrates every existing `district_team` admin up to `division_team`,
 *      using their posting district's division.
 *
 *   node scripts/seed-divisions.js
 */
require("dotenv").config();
const prisma = require("../src/prisma");
const { STATE_DIVISIONS } = require("../src/lib/divisions");

async function main() {
  let districtsUpdated = 0;
  for (const [state, divisions] of Object.entries(STATE_DIVISIONS)) {
    console.log(`\n${state}:`);
    for (const [division, districtNames] of Object.entries(divisions)) {
      const { count } = await prisma.district.updateMany({
        where: { name: { in: districtNames }, state },
        data: { division }
      });
      districtsUpdated += count;
      if (count !== districtNames.length) {
        const found = await prisma.district.findMany({
          where: { name: { in: districtNames }, state },
          select: { name: true }
        });
        const missing = districtNames.filter((n) => !found.some((f) => f.name === n));
        if (missing.length) console.warn(`  ⚠ ${division}: district(s) not found — ${missing.join(", ")}`);
      } else {
        console.log(`  ✓ ${division}: ${count} district(s)`);
      }
    }
    const total = await prisma.district.count({ where: { state } });
    const withDivision = await prisma.district.count({ where: { state, division: { not: null } } });
    if (withDivision !== total) console.warn(`  ⚠ ${state}: ${total - withDivision}/${total} district(s) still have no division.`);
  }
  console.log(`\nDistricts stamped with a division: ${districtsUpdated}`);

  const legacy = await prisma.user.findMany({
    where: { role: "district_team" },
    select: { id: true, name: true, postingDistrict: { select: { name: true, division: true } } }
  });

  let migrated = 0;
  for (const u of legacy) {
    const division = u.postingDistrict?.division;
    if (!division) {
      console.warn(`  ⚠ ${u.name}: no posting district / division — left as district_team.`);
      continue;
    }
    await prisma.user.update({ where: { id: u.id }, data: { role: "division_team", division } });
    console.log(`  ${u.name}: district_team (${u.postingDistrict.name}) → division_team (${division})`);
    migrated++;
  }
  console.log(`Admins migrated district_team → division_team: ${migrated}/${legacy.length}`);

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
