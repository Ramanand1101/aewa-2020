/**
 * One-time data migration: MongoDB  →  Supabase Postgres (via Prisma).
 *
 *   MONGODB_URI   — source (kept in .env for this)
 *   DATABASE_URL  — target (Supabase pooled connection)
 *
 * Run AFTER `npx prisma db push` has created the tables:
 *   npm run migrate:data
 *
 * Idempotent: uses upsert on the string id, so re-running syncs rather than
 * duplicating. Rows that fail validation are skipped and listed at the end.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const prisma = require("../src/prisma");

const oid = (v) => (v == null ? null : String(v));
const str = (v, fallback = null) => {
  const s = v == null ? "" : String(v).trim();
  return s === "" ? fallback : s;
};
const num = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const date = (v, fallback = null) => {
  if (!v) return fallback;
  const d = new Date(v);
  return isNaN(d.getTime()) ? fallback : d;
};
const enumOr = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);

const failures = [];
function record(collection, doc, err) {
  failures.push({ collection, id: oid(doc?._id), reason: err.message });
}

async function run(label, docs, mapFn, model) {
  process.stdout.write(`• ${label}: ${docs.length} docs … `);
  let ok = 0;
  const BATCH = 25;
  for (let i = 0; i < docs.length; i += BATCH) {
    const slice = docs.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async (doc) => {
        try {
          const data = mapFn(doc);
          await prisma[model].upsert({ where: { id: data.id }, create: data, update: data });
          ok += 1;
        } catch (err) {
          record(label, doc, err);
        }
      })
    );
    process.stdout.write(".");
  }
  console.log(` ${ok} migrated${ok < docs.length ? `, ${docs.length - ok} skipped` : ""}`);
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI not set");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL not set");

  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const load = (name) => db.collection(name).find({}).toArray();

  const [
    districts, blocks, users, sahyogs, kanyadans,
    contactMessages, newsletters, galleryItems, siteSlides, homeContents, paymentConfigs
  ] = await Promise.all([
    load("districts"), load("blocks"), load("users"), load("sahyogs"), load("kanyadans"),
    load("contactmessages"), load("newsletters"), load("galleryitems"), load("siteslides"),
    load("homecontents"), load("paymentconfigs")
  ]);

  // Order matters: districts → blocks → users (FKs).
  await run("District", districts, (d) => ({
    id: oid(d._id),
    name: str(d.name, "Unknown"),
    state: str(d.state, "Uttar Pradesh"),
    createdAt: date(d.createdAt, new Date()),
    updatedAt: date(d.updatedAt, new Date())
  }), "district");

  const districtIds = new Set(districts.map((d) => oid(d._id)));

  await run("Block", blocks, (d) => {
    const districtId = oid(d.district);
    if (!districtIds.has(districtId)) throw new Error(`orphan block — district ${districtId} missing`);
    return {
      id: oid(d._id),
      name: str(d.name, "Unknown"),
      districtId,
      createdAt: date(d.createdAt, new Date()),
      updatedAt: date(d.updatedAt, new Date())
    };
  }, "block");

  const blockIds = new Set(blocks.map((d) => oid(d._id)));

  await run("User", users, (d) => {
    const pd = oid(d.postingDistrict);
    const pb = oid(d.postingBlock);
    return {
      id: oid(d._id),
      name: str(d.name, "—"),
      fatherOrHusbandName: str(d.fatherOrHusbandName, "—"),
      aadhaarNumber: str(d.aadhaarNumber), // "" → null (keeps @unique happy)
      pan: str(d.pan) || `MISSING${oid(d._id).slice(-6).toUpperCase()}`,
      email: str(d.email) || `missing+${oid(d._id)}@aewa.local`,
      phone: str(d.phone) || oid(d._id).slice(-10),
      passwordHash: str(d.passwordHash, "!"),
      membershipId: str(d.membershipId),
      userType: enumOr(d.userType, ["A", "B", "C", "D"], "D"),
      dob: date(d.dob, new Date("1970-01-01")),
      gender: enumOr(d.gender, ["Male", "Female"], "Male"),
      nomineeName: str(d.nomineeName, "—"),
      nomineeRelation: str(d.nomineeRelation, "—"),
      nomineeMobile: str(d.nomineeMobile, "0000000000"),
      profession: str(d.profession),
      workplace: str(d.workplace),
      designation: str(d.designation, "—"),
      headQuarter: str(d.headQuarter, "—"),
      companyName: str(d.companyName, "—"),
      state: str(d.state, "Uttar Pradesh"),
      address: str(d.address, "—"),
      pincode: str(d.pincode, "000000"),
      postingDistrictId: districtIds.has(pd) ? pd : null,
      postingBlockId: blockIds.has(pb) ? pb : null,
      referralSource: str(d.referralSource, "—"),
      termsAccepted: d.termsAccepted ?? true,
      paymentScreenshotUrl: str(d.paymentScreenshotUrl),
      paymentTransactionId: str(d.paymentTransactionId),
      paymentAmount: d.paymentAmount == null ? null : num(d.paymentAmount),
      paymentOcrVerified: Boolean(d.paymentOcrVerified),
      profilePhotoUrl: str(d.profilePhotoUrl),
      idProofUrl: str(d.idProofUrl),
      role: enumOr(d.role, ["member", "district_team", "state_team", "super_admin"], "member"),
      permissions: Array.isArray(d.permissions) ? d.permissions.map(String) : [],
      status: enumOr(d.status, ["pending", "active", "suspended"], "pending"),
      lastContributionAt: date(d.lastContributionAt),
      validUntil: date(d.validUntil),
      joinedAt: date(d.joinedAt, date(d.createdAt, new Date())),
      createdAt: date(d.createdAt, new Date()),
      updatedAt: date(d.updatedAt, new Date())
    };
  }, "user");

  await run("Sahyog", sahyogs, (d) => ({
    id: oid(d._id),
    alertNumber: Math.trunc(num(d.alertNumber, 0)),
    memberName: str(d.memberName, "—"),
    membershipId: str(d.membershipId),
    district: str(d.district, "—"),
    category: enumOr(d.category, ["A", "B", "C", "D"], null),
    reason: enumOr(d.reason, ["death", "medical", "kanyadan", "education", "other"], "death"),
    amountCollected: num(d.amountCollected, 0),
    beneficiaryName: str(d.beneficiaryName),
    status: enumOr(d.status, ["ongoing", "completed"], "ongoing"),
    remarks: str(d.remarks),
    date: date(d.date, date(d.createdAt, new Date())),
    createdAt: date(d.createdAt, new Date()),
    updatedAt: date(d.updatedAt, new Date())
  }), "sahyog");

  await run("Kanyadan", kanyadans, (d) => ({
    id: oid(d._id),
    applicantName: str(d.applicantName, "—"),
    membershipId: str(d.membershipId, "—"),
    daughterName: str(d.daughterName, "—"),
    district: str(d.district, "—"),
    marriageDate: date(d.marriageDate),
    amountSanctioned: d.amountSanctioned == null ? null : num(d.amountSanctioned),
    status: enumOr(d.status, ["applied", "under_review", "approved", "disbursed", "rejected"], "applied"),
    remarks: str(d.remarks),
    createdAt: date(d.createdAt, new Date()),
    updatedAt: date(d.updatedAt, new Date())
  }), "kanyadan");

  await run("ContactMessage", contactMessages, (d) => ({
    id: oid(d._id),
    name: str(d.name, "—"),
    email: str(d.email),
    phone: str(d.phone, "—"),
    district: str(d.district),
    message: str(d.message, "—"),
    status: enumOr(d.status, ["new", "read", "resolved"], "new"),
    createdAt: date(d.createdAt, new Date()),
    updatedAt: date(d.updatedAt, new Date())
  }), "contactMessage");

  await run("Newsletter", newsletters, (d) => ({
    id: oid(d._id),
    name: str(d.name),
    email: str(d.email) || `missing+${oid(d._id)}@aewa.local`,
    createdAt: date(d.createdAt, new Date()),
    updatedAt: date(d.updatedAt, new Date())
  }), "newsletter");

  await run("GalleryItem", galleryItems, (d) => ({
    id: oid(d._id),
    title: str(d.title),
    imageUrl: str(d.imageUrl, ""),
    publicId: str(d.publicId),
    category: enumOr(d.category, ["news_cutting", "event", "photo", "about"], "photo"),
    publication: str(d.publication),
    publishedDate: date(d.publishedDate),
    width: d.width == null ? null : Math.trunc(num(d.width)),
    height: d.height == null ? null : Math.trunc(num(d.height)),
    order: Math.trunc(num(d.order, 0)),
    visible: d.visible ?? true,
    createdAt: date(d.createdAt, new Date()),
    updatedAt: date(d.updatedAt, new Date())
  }), "galleryItem");

  await run("SiteSlide", siteSlides, (d) => ({
    id: oid(d._id),
    section: enumOr(d.section, ["hero", "about", "cause1", "cause2", "cause3", "cause4"], "hero"),
    imageUrl: str(d.imageUrl, ""),
    publicId: str(d.publicId),
    alt: str(d.alt),
    order: Math.trunc(num(d.order, 0)),
    visible: d.visible ?? true,
    createdAt: date(d.createdAt, new Date()),
    updatedAt: date(d.updatedAt, new Date())
  }), "siteSlide");

  // Singletons — collapse to one row with a fixed id.
  if (homeContents[0]) {
    const { _id, __v, createdAt, updatedAt, ...rest } = homeContents[0];
    await prisma.homeContent.upsert({
      where: { id: "singleton" },
      create: { id: "singleton", ...rest },
      update: rest
    });
    console.log("• HomeContent: singleton migrated");
  }
  if (paymentConfigs[0]) {
    const { _id, __v, createdAt, updatedAt, ...rest } = paymentConfigs[0];
    if (rest.joiningFees && typeof rest.joiningFees !== "object") delete rest.joiningFees;
    await prisma.paymentConfig.upsert({
      where: { id: "singleton" },
      create: { id: "singleton", ...rest },
      update: rest
    });
    console.log("• PaymentConfig: singleton migrated");
  }

  await mongoose.disconnect();
  await prisma.$disconnect();

  if (failures.length) {
    console.log(`\n⚠ ${failures.length} row(s) skipped:`);
    for (const f of failures) console.log(`  [${f.collection}] ${f.id} — ${f.reason}`);
    process.exitCode = 1;
  } else {
    console.log("\n✔ All data migrated cleanly.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
