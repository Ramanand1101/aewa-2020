/**
 * One-time import of the sahyog (support) cases shared by the org.
 * Idempotent: skips a row if one with the same alertNumber + memberName exists.
 *   node scripts/import-sahyog.js
 * Amounts/spellings are best-effort from the source message — review &
 * correct in Admin → Sahyog afterwards.
 */
require("dotenv").config();
const prisma = require("../src/prisma");

const DATE = new Date("2025-11-15");

// reason enum: death | medical | kanyadan | education | other
const ROWS = [
  // ── Medical (serious illness, hospitalised) ──
  { memberName: "श्री वरुणधर द्विवेदी", district: "Gonda", reason: "medical", amountCollected: 115000, remarks: "ब्रेन हैमरेज" },
  { memberName: "श्री दुर्गेश कुमार", district: "Basti", reason: "medical", amountCollected: 100000, remarks: "कैंसर" },
  { memberName: "श्री कृष्ण कुमार पाठक", district: "Ayodhya", reason: "medical", amountCollected: 50000, remarks: "फिट्टो सीड्स · बैक बोन" },
  { memberName: "श्री लक्ष्मी कांत", district: "Kannauj", reason: "medical", amountCollected: 100000, remarks: "सया जी सीड्स · ब्रेन हैमरेज / पैरालाईसिस" },

  // ── Death (असमय विदा) ──
  { memberName: "स्व. अरुण कुमार मौर्य", district: "Gonda", reason: "death", amountCollected: 220000, remarks: "धानुका" },
  { memberName: "स्व. अमित शर्मा", district: "Ghazipur", reason: "death", amountCollected: 175000, remarks: "नामधारी सीड्स" },
  { memberName: "स्व. सतीश तिवारी", district: "Bahraich", reason: "death", amountCollected: 110000, remarks: "" },
  { memberName: "स्व. विपिन पाण्डेय", district: "Barabanki", reason: "death", amountCollected: 135000, remarks: "SBC" },
  { memberName: "स्व. अमरेंद्र सिंह (जूनियर)", district: "Gorakhpur", reason: "death", amountCollected: 375000, remarks: "" },

  // ── Accident — support given (admitted < 24h, no insurance payout) ──
  { memberName: "श्री अमित सिंह", district: "Varanasi", reason: "other", amountCollected: 64000, remarks: "नाथ सीड्स · सड़क दुर्घटना" },
  { memberName: "श्री अनूप तिवारी", district: "Balrampur", reason: "other", amountCollected: 23500, remarks: "त्रिमूर्ति सीड्स · सड़क दुर्घटना" },
  { memberName: "श्री विजय तिवारी", district: "Gonda", reason: "other", amountCollected: 52000, remarks: "मानसून एग्रो · सड़क दुर्घटना" },
  { memberName: "श्री जितेंद्र तिवारी", district: "Sultanpur", reason: "other", amountCollected: 19000, remarks: "सीरा सीड्स · सड़क दुर्घटना" },
  { memberName: "श्री शिवम मिश्रा", district: "Bahraich", reason: "other", amountCollected: 12000, remarks: "बायर, गिलौला · सड़क दुर्घटना" },
  { memberName: "श्री विपिन पाण्डेय", district: "Siddharthnagar", reason: "other", amountCollected: 46500, remarks: "मनसा सीड्स · सड़क दुर्घटना" },
  { memberName: "श्री आकाश प्रजापति", district: "Prayagraj", reason: "other", amountCollected: 48700, remarks: "सड़क दुर्घटना" },
  { memberName: "श्री अनुज सिंह", district: "Sitapur", reason: "other", amountCollected: 38357, remarks: "मनसा सीड्स · सड़क दुर्घटना" },
  { memberName: "श्री श्रुतसेन दुबे", district: "Siddharthnagar", reason: "other", amountCollected: 20282, remarks: "यूरोग्रीन · सड़क दुर्घटना" },
  { memberName: "श्री दीपक अवस्थी", district: "Sitapur", reason: "other", amountCollected: 43700, remarks: "स्वरूप केमिकल्स · सड़क दुर्घटना" },

  // ── Accident — minor injuries, no insurance (org helped as possible) ──
  { memberName: "श्री सुरेश मद्धेशिया", district: "Siddharthnagar", reason: "other", amountCollected: 0, remarks: "IIL · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री हरि बंश यादव", district: "Ayodhya", reason: "other", amountCollected: 0, remarks: "अंकुर सीड्स · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री सर्वेश सिंह", district: "Bahraich", reason: "other", amountCollected: 0, remarks: "एग्रोस्टार · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री रत्नाकर तिवारी", district: "Ayodhya", reason: "other", amountCollected: 0, remarks: "साई क्रॉप · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री राहुल पाण्डेय", district: "Gorakhpur", reason: "other", amountCollected: 0, remarks: "इंडियन क्रॉप · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री आनंद सिंह", district: "Bhinga", reason: "other", amountCollected: 0, remarks: "शक्ति सीड्स · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री रवि प्रकाश शुक्ला", district: "Gonda", reason: "other", amountCollected: 0, remarks: "सीजेंटा · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री विजय राजपूत", district: "Kannauj", reason: "other", amountCollected: 0, remarks: "लक्ष्मी सीड्स · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री हर्षवर्धन गिरि", district: "Mau", reason: "other", amountCollected: 0, remarks: "सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री राज नारायण सिंह", district: "Ambedkar Nagar", reason: "other", amountCollected: 0, remarks: "नंदी फ़र्टिलाइज़र्स · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री विनोद सिंह", district: "Ayodhya", reason: "other", amountCollected: 0, remarks: "क्रिस्टल सीड्स · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री आनंद सिंह", district: "Varanasi", reason: "other", amountCollected: 0, remarks: "मानसून एग्रो · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री महेन्द्र प्रजापति", district: "Parsatola", reason: "other", amountCollected: 0, remarks: "एडवांटा सीड्स · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री धर्मेंद्र मिश्रा", district: "Bahraich", reason: "other", amountCollected: 0, remarks: "JU · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री जंग बहादुर मौर्य", district: "Basti", reason: "other", amountCollected: 0, remarks: "सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री राहुल मौर्य", district: "Sonbhadra", reason: "other", amountCollected: 0, remarks: "करनूल सीड्स · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री प्रभात सिंह", district: "Bahraich", reason: "other", amountCollected: 0, remarks: "यूरोग्रीन · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री यशवंत सिंह", district: "Mau", reason: "other", amountCollected: 0, remarks: "यूरोग्रीन, गोसाईगंज · सड़क दुर्घटना (मामूली चोट)" },
  { memberName: "श्री मुकेश वर्मा", district: "Bahraich", reason: "other", amountCollected: 0, remarks: "इन्विक्टा सीड्स · सड़क दुर्घटना (मामूली चोट)" }
];

async function main() {
  const startAt = (await prisma.sahyog.aggregate({ _max: { alertNumber: true } }))._max.alertNumber || 0;
  let n = startAt;
  let created = 0;
  let skipped = 0;

  for (const row of ROWS) {
    const exists = await prisma.sahyog.findFirst({
      where: { memberName: row.memberName, remarks: row.remarks || null, reason: row.reason }
    });
    if (exists) {
      skipped += 1;
      continue;
    }
    n += 1;
    await prisma.sahyog.create({
      data: {
        alertNumber: n,
        memberName: row.memberName,
        district: row.district,
        reason: row.reason,
        amountCollected: row.amountCollected,
        remarks: row.remarks || null,
        status: "completed",
        date: DATE
      }
    });
    created += 1;
  }

  const total = await prisma.sahyog.aggregate({ _sum: { amountCollected: true }, _count: { _all: true } });
  console.log(`✔ ${created} created, ${skipped} skipped.`);
  console.log(`  Sahyog rows now: ${total._count._all}, total disbursed: ₹${(total._sum.amountCollected || 0).toLocaleString("en-IN")}`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
