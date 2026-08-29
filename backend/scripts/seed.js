require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");
const Sahyog = require("../src/models/Sahyog");
const District = require("../src/models/District");
const Block = require("../src/models/Block");
const UP_LOCATIONS = require("./data/upLocations");
const NEIGHBOURING_STATE_DISTRICTS = require("./data/neighbouringStates");

async function seedLocations() {
  const existingCount = await District.countDocuments();
  if (existingCount > 0) {
    console.log("↷ Districts already seeded, skipping location seed.");
    return;
  }

  for (const [districtName, blockNames] of Object.entries(UP_LOCATIONS)) {
    const district = await District.create({ name: districtName });
    await Block.insertMany(blockNames.map((name) => ({ name, district: district._id })));
  }
  console.log(`✔ Seeded ${Object.keys(UP_LOCATIONS).length} districts and their blocks`);
}

// Districts (no blocks) for the states bordering UP. Runs every time and is
// idempotent — safe to re-run against a DB that already has UP districts.
async function seedNeighbouringStates() {
  // Older deployments have a stale unique index on `name` alone, which would
  // reject districts that share a name with a UP district (e.g. Pratapgarh,
  // Balrampur). District.js now indexes on {name, state} instead.
  try {
    await District.collection.dropIndex("name_1");
  } catch (err) {
    if (err.codeName !== "IndexNotFound") throw err;
  }
  await District.syncIndexes();

  let created = 0;
  for (const [state, districtNames] of Object.entries(NEIGHBOURING_STATE_DISTRICTS)) {
    for (const name of districtNames) {
      const res = await District.updateOne(
        { name, state },
        { $setOnInsert: { name, state } },
        { upsert: true }
      );
      if (res.upsertedCount) created += 1;
    }
  }
  if (created > 0) {
    console.log(`✔ Seeded ${created} new districts across ${Object.keys(NEIGHBOURING_STATE_DISTRICTS).length} neighbouring states`);
  } else {
    console.log("↷ Neighbouring state districts already seeded, skipping.");
  }
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);

  await seedLocations();
  await seedNeighbouringStates();

  const prayagraj = await District.findOne({ name: "Prayagraj" });
  const prayagrajBlock = await Block.findOne({ district: prayagraj._id });

  const existingAdmin = await User.findOne({ email: "admin@nsctup.com" });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash("Admin@123", 10);
    await User.create({
      name: "Super Admin",
      fatherOrHusbandName: "N/A",
      aadhaarNumber: "999999999999",
      pan: "AAAAA9999A",
      email: "admin@nsctup.com",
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
      postingDistrict: prayagraj._id,
      postingBlock: prayagrajBlock._id,
      referralSource: "Seed script",
      termsAccepted: true,
      membershipId: "AEWA-ADMIN-000001",
      role: "super_admin",
      status: "active"
    });
    console.log("✔ Admin created — email: admin@nsctup.com / password: Admin@123 (change immediately)");
  }

  const sahyogCount = await Sahyog.countDocuments();
  if (sahyogCount === 0) {
    await Sahyog.create({
      alertNumber: 7,
      memberName: "Sample Member",
      district: "Prayagraj",
      category: "A",
      reason: "death",
      amountCollected: 1430010,
      status: "completed",
      remarks: "परिवार को समय पर सहायता प्राप्त हुई।",
      date: new Date()
    });
    console.log("✔ Sample Sahyog record inserted");
  }

  await mongoose.disconnect();
  console.log("Seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
