/**
 * One-time: create the first road-accident (minor injury, no insurance)
 * assistance batch, and remove the 19 duplicate ₹0 rows that were imported
 * into Sahyog earlier for the same members.
 *   node scripts/seed-accident-aid.js
 */
require("dotenv").config();
const prisma = require("../src/prisma");

const MEMBERS = [
  { name: "सुरेश मद्धेशिया जी", detail: "IIL, सिद्धार्थनगर" },
  { name: "हरि बंश यादव जी", detail: "अंकुर सीड्स, अयोध्या" },
  { name: "सर्वेश सिंह जी", detail: "एग्रोस्टार, बहराइच" },
  { name: "रत्नाकर तिवारी जी", detail: "साई क्रॉप, अयोध्या" },
  { name: "राहुल पाण्डेय जी", detail: "इंडियन क्रॉप, गोरखपुर" },
  { name: "आनंद सिंह जी", detail: "शक्ति सीड्स, भिनगा" },
  { name: "रवि प्रकाश शुक्ला जी", detail: "सीजेंटा, गोंडा" },
  { name: "विजय राजपूत जी", detail: "लक्ष्मी सीड्स, कन्नौज" },
  { name: "हर्षवर्धन गिरि जी", detail: "मऊ" },
  { name: "राज नारायण सिंह जी", detail: "नंदी फर्टिलाइजर्स, अम्बेडकर नगर" },
  { name: "विनोद सिंह जी", detail: "क्रिस्टल सीड्स, अयोध्या" },
  { name: "आनंद सिंह जी", detail: "मानसून एग्रो, वाराणसी" },
  { name: "महेन्द्र प्रजापति जी", detail: "एडवांटा सीड्स, परसाटोला" },
  { name: "धर्मेंद्र मिश्रा जी", detail: "JU, बहराइच" },
  { name: "जंग बहादुर मौर्य जी", detail: "बस्ती" },
  { name: "राहुल मौर्य जी", detail: "करनूल सीड्स, सोनभद्र" },
  { name: "प्रभात सिंह जी", detail: "यूरोग्रीन, बहराइच" },
  { name: "यशवंत सिंह जी", detail: "यूरोग्रीन, गोसाईगंज, मऊ" },
  { name: "मुकेश वर्मा जी", detail: "इन्विक्टा सीड्स, बहराइच" }
];

const NOTE_HI =
  'AEWA संगठन के प्रारंभ से अब तक ऐसे कई सदस्य रहे हैं, जो सड़क हादसों में मामूली रूप से घायल हुए। इन दुर्घटनाओं में उनका लगभग ₹10,000 या उसके आसपास का उपचार खर्च हुआ। बीमा कंपनी के नियमानुसार 24 घंटे अस्पताल में भर्ती न रहने के कारण इन सदस्यों को बीमा कंपनी से कोई आर्थिक सहायता प्राप्त नहीं हो सकी। ऐसी स्थिति में AEWA संगठन द्वारा संगठन के नियमानुसार प्रत्येक सदस्य को ₹5,000 की नकद आर्थिक सहायता प्रदान की गई।';
const NOTE_EN =
  "Since AEWA's inception, several members have been slightly injured in road accidents, with treatment costs around ₹10,000. Because they were not admitted to hospital for 24 hours, insurance rules meant they received nothing from the insurer. In such cases AEWA, per its own rules, provided ₹5,000 in cash assistance to each member.";

async function main() {
  const exists = await prisma.accidentAidBatch.findFirst({
    where: { periodHi: { contains: "31 मार्च 2026" } }
  });
  if (exists) {
    console.log("↷ Batch for '31 मार्च 2026' already exists, skipping create.");
  } else {
    const b = await prisma.accidentAidBatch.create({
      data: {
        periodHi: "संगठन के प्रारंभ से 31 मार्च 2026 तक",
        periodEn: "From inception to 31 March 2026",
        noteHi: NOTE_HI,
        noteEn: NOTE_EN,
        perMember: 5000,
        members: MEMBERS,
        order: 0,
        visible: true
      }
    });
    console.log(`✔ Created batch ${b.id} with ${MEMBERS.length} members (₹${(5000 * MEMBERS.length).toLocaleString("en-IN")}).`);
  }

  // Remove the earlier duplicate ₹0 Sahyog rows for the same minor-injury cases.
  const del = await prisma.sahyog.deleteMany({
    where: { reason: "other", amountCollected: 0, remarks: { contains: "मामूली चोट" } }
  });
  console.log(`✔ Removed ${del.count} duplicate ₹0 Sahyog rows.`);

  const t = await prisma.sahyog.aggregate({ _sum: { amountCollected: true }, _count: { _all: true } });
  console.log(`  Sahyog rows now: ${t._count._all}, total: ₹${(t._sum.amountCollected || 0).toLocaleString("en-IN")}`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
