/**
 * One-time: seed the first two Sahyog registers (accident aid + gift marriage)
 * and remove any leftover ₹0 accident rows from the Sahyog table.
 *   node scripts/seed-registers.js
 */
require("dotenv").config();
const prisma = require("../src/prisma");

const NOTE_HI =
  'AEWA संगठन के प्रारंभ से अब तक ऐसे कई सदस्य रहे हैं, जो सड़क हादसों में मामूली रूप से घायल हुए। इन दुर्घटनाओं में उनका लगभग ₹10,000 या उसके आसपास का उपचार खर्च हुआ। बीमा कंपनी के नियमानुसार 24 घंटे अस्पताल में भर्ती न रहने के कारण इन सदस्यों को बीमा कंपनी से कोई आर्थिक सहायता प्राप्त नहीं हो सकी। ऐसी स्थिति में AEWA संगठन द्वारा प्रत्येक सदस्य को ₹5,000 की नकद आर्थिक सहायता प्रदान की गई।';
const NOTE_EN =
  "Since AEWA's inception, several members have been slightly injured in road accidents, with treatment costs around ₹10,000. As they were not admitted to hospital for 24 hours, insurance rules meant they received nothing from the insurer. In such cases AEWA provided ₹5,000 in cash assistance to each member.";

const ACCIDENT = [
  ["सुरेश मद्धेशिया जी", "सिद्धार्थनगर", "IIL"],
  ["हरि बंश यादव जी", "अयोध्या", "अंकुर सीड्स"],
  ["सर्वेश सिंह जी", "बहराइच", "एग्रोस्टार"],
  ["रत्नाकर तिवारी जी", "अयोध्या", "साई क्रॉप"],
  ["राहुल पाण्डेय जी", "गोरखपुर", "इंडियन क्रॉप"],
  ["आनंद सिंह जी", "भिनगा", "शक्ति सीड्स"],
  ["रवि प्रकाश शुक्ला जी", "गोंडा", "सीजेंटा"],
  ["विजय राजपूत जी", "कन्नौज", "लक्ष्मी सीड्स"],
  ["हर्षवर्धन गिरि जी", "मऊ", ""],
  ["राज नारायण सिंह जी", "अम्बेडकर नगर", "नंदी फर्टिलाइजर्स"],
  ["विनोद सिंह जी", "अयोध्या", "क्रिस्टल सीड्स"],
  ["आनंद सिंह जी", "वाराणसी", "मानसून एग्रो"],
  ["महेन्द्र प्रजापति जी", "परसाटोला", "एडवांटा सीड्स"],
  ["धर्मेंद्र मिश्रा जी", "बहराइच", "JU"],
  ["जंग बहादुर मौर्य जी", "बस्ती", ""],
  ["राहुल मौर्य जी", "सोनभद्र", "करनूल सीड्स"],
  ["प्रभात सिंह जी", "बहराइच", "यूरोग्रीन"],
  ["यशवंत सिंह जी", "गोसाईगंज, मऊ", "यूरोग्रीन"],
  ["मुकेश वर्मा जी", "बहराइच", "इन्विक्टा सीड्स"]
].map(([name, hq, company]) => ({ date: "", mode: "", name, hq, company, givenBy: "", amount: 0 }));

// Gift Marriage 2025.26 — Date, Cheque/Cash, Name, Hq, Company, Given By, Amount
const GIFT = [
  ["02/04/2025", "000098", "Sukhdev Varma'Daughter", "Bahraich", "Dehat", "Srikant", 5100],
  ["19/04/2025", "000104", "Adarsh Raj Vishen'Sister", "Prayagraj", "Byer BLF", "Srivastav Urogreen", 5100],
  ["01/05/2025", "000105", "Kaushlendra Singh'Sister", "Nababganj Gonda", "Nandi Fertilisers", "Mukesh Pandey", 5100],
  ["07/07/2025", "000109", "Pawan Pandey'Sister", "Jhansi", "Smith N Smith", "Baijnath Singh", 5100],
  ["21/08/2025", "000110", "Surjeet Kumar", "Bahraich Jarwal", "Cortiva", "Nikhil Singh", 5100],
  ["23/09/2025", "000120", "Sarvesh 'Sister Gonda", "Jaunpur", "Advanta", "Kuldeep Tiwari", 5000],
  ["29/11/2025", "000182", "Ashutosh Tiwari'Sister", "Sultanpur", "Shambhavi Seeds", "Kamal Nayan, Ramesh Tiwari", 5100],
  ["08/02/2026", "000193", "Sangam Dubey'Sister", "Bareilly", "Patil Bio", "Brijendra Dubey, Skt", 5100],
  ["11/02/2026", "000195", "Ranjeet Kumar", "Hazaribagh", "Delta", "Dhananjay Sir Delta", 5100],
  ["13/02/2026", "000197", "Baijnath Singh", "Bahraich", "Smith N Smith", "Pawan Mishra, Skt", 5100],
  ["24/02/2026", "000199", "Abhay Diwedi 'Sister", "Gorakhpur", "Zytex", "Omkar Mani GKP", 5100],
  ["06/03/2026", "000198", "Vijay Kumar Tripathi", "Balrampur", "Monsoon Agro", "Jayant Singh with Team", 5100],
  ["18/03/2026", "000203", "Satendra Yadav", "Ayodhya", "UPL Sas", "Solanki / Skt", 5100]
].map(([date, mode, name, hq, company, givenBy, amount]) => ({ date, mode, name, hq, company, givenBy, amount }));

async function upsertRegister(kind, periodHi, periodEn, extra) {
  const existing = await prisma.sahyogRegister.findFirst({ where: { kind, periodEn } });
  if (existing) {
    console.log(`↷ ${kind} / ${periodEn} already exists — updating rows.`);
    return prisma.sahyogRegister.update({ where: { id: existing.id }, data: { periodHi, ...extra } });
  }
  return prisma.sahyogRegister.create({ data: { kind, periodHi, periodEn, ...extra } });
}

async function main() {
  const a = await upsertRegister("accident", "संगठन के प्रारंभ से 31 मार्च 2026 तक", "From inception to 31 March 2026", {
    titleHi: "सड़क दुर्घटना में घायल सदस्यों को सहायता",
    titleEn: "Aid for members injured in road accidents",
    noteHi: NOTE_HI,
    noteEn: NOTE_EN,
    flatAmount: 5000,
    rows: ACCIDENT,
    order: 1
  });
  console.log(`✔ accident register: ${ACCIDENT.length} rows, ₹${(5000 * ACCIDENT.length).toLocaleString("en-IN")}`);

  const g = await upsertRegister("gift_marriage", "अप्रैल 2025 – मार्च 2026", "April 2025 – March 2026", {
    titleHi: "सदस्य की बेटी / बहन की शादी — उपहार",
    titleEn: "Employee Daughter / Sister Marriage — Gift",
    flatAmount: 0,
    rows: GIFT,
    order: 0
  });
  const gTotal = GIFT.reduce((s, r) => s + r.amount, 0);
  console.log(`✔ gift_marriage register: ${GIFT.length} rows, ₹${gTotal.toLocaleString("en-IN")}`);

  const del = await prisma.sahyog.deleteMany({
    where: { reason: "other", amountCollected: 0, remarks: { contains: "मामूली चोट" } }
  });
  console.log(`✔ removed ${del.count} leftover ₹0 Sahyog rows`);

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
