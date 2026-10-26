require("dotenv").config();
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const prisma = require("../src/prisma");
const UP_LOCATIONS = require("./data/upLocations");
const NEIGHBOURING_STATE_DISTRICTS = require("./data/neighbouringStates");

async function seedLocations() {
  const existing = await prisma.district.count();
  if (existing > 0) {
    console.log("↷ Districts already seeded, skipping UP location seed.");
    return;
  }
  await prisma.district.createMany({
    data: Object.keys(UP_LOCATIONS).map((name) => ({ name, state: "Uttar Pradesh" })),
    skipDuplicates: true
  });
  console.log(`✔ Seeded ${Object.keys(UP_LOCATIONS).length} UP districts`);
}

// Districts (no blocks) for the states bordering UP. Idempotent.
async function seedNeighbouringStates() {
  let ensured = 0;
  for (const [state, districtNames] of Object.entries(NEIGHBOURING_STATE_DISTRICTS)) {
    for (const name of districtNames) {
      await prisma.district.upsert({
        where: { name_state: { name, state } },
        create: { name, state },
        update: {}
      });
      ensured += 1;
    }
  }
  console.log(`✔ Ensured ${ensured} neighbouring-state districts`);
}

async function main() {
  await seedLocations();
  await seedNeighbouringStates();

  const prayagraj = await prisma.district.findFirst({ where: { name: "Prayagraj" } });

  const adminEmail = "aewa2020tech@gmail.com";
  const existingAdmin = await prisma.user.findFirst({ where: { email: adminEmail } });
  if (!existingAdmin) {
    // Never a fixed, published password — a repo-wide-known credential on a
    // super_admin account is a standing compromise. ADMIN_SEED_PASSWORD lets
    // an operator set one deliberately; otherwise a random one is generated
    // and printed once (change it via /dashboard/password immediately after).
    const seedPassword = process.env.ADMIN_SEED_PASSWORD || crypto.randomBytes(9).toString("base64url");
    const passwordHash = await bcrypt.hash(seedPassword, 10);
    await prisma.user.create({
      data: {
        name: "Super Admin",
        fatherOrHusbandName: "N/A",
        pan: "AAAAA9999A",
        email: adminEmail,
        phone: "9999999999",
        passwordHash,
        userType: "D",
        dob: new Date("1990-01-01"),
        gender: "Male",
        nomineeName: "N/A",
        nomineeRelation: "N/A",
        nomineeMobile: "9999999999",
        designation: "Administrator",
        headQuarter: "Prayagraj",
        companyName: "AEWA",
        address: "AEWA Head Office, Prayagraj",
        pincode: "211001",
        postingDistrictId: prayagraj ? prayagraj.id : null,
        referralSource: "Seed script",
        termsAccepted: true,
        membershipId: "AEWA-ADMIN-000001",
        role: "super_admin",
        status: "active"
      }
    });
    console.log(`✔ Admin created — email: ${adminEmail} / password: ${seedPassword} (shown once — change it immediately after logging in)`);
  } else {
    console.log("↷ Admin already exists, skipping.");
  }

  const sahyogCount = await prisma.sahyog.count();
  if (sahyogCount === 0) {
    await prisma.sahyog.create({
      data: {
        alertNumber: 7,
        memberName: "Sample Member",
        district: "Prayagraj",
        category: "A",
        reason: "death",
        amountCollected: 1430010,
        status: "completed",
        remarks: "परिवार को समय पर सहायता प्राप्त हुई।",
        date: new Date()
      }
    });
    console.log("✔ Sample Sahyog record inserted");
  }

  await prisma.$disconnect();
  console.log("Seed complete.");
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
