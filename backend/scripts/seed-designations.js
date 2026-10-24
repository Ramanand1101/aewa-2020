/**
 * One-time (idempotent) migration of the designation list that used to live
 * hardcoded in frontend/src/lib/designationFullForms.js and
 * postDesignations.js into the new Designation table, so it becomes
 * admin-editable from /admin/designations instead of needing a code deploy.
 *
 *   node scripts/seed-designations.js
 */
require("dotenv").config();
const prisma = require("../src/prisma");

// Mirrors DESIGNATION_FULL_FORMS from the old frontend/src/lib/
// designationFullForms.js, plus one catch-all row per category (the old
// postDesignations.js's trailing "etc. & equivalent posts" entry).
const DATA = {
  A: {
    DRM: "Divisional Regional Manager",
    ARM: "Area Regional Manager",
    DSM: "District Sales Manager",
    RSM: "Regional Sales Manager",
    RM: "Regional Manager",
    BM: "Branch Manager / Business Manager",
    ZM: "Zonal Manager",
    ZSM: "Zonal Sales Manager",
    AGM: "Assistant General Manager",
    GM: "General Manager",
    VP: "Vice President",
    CEO: "Chief Executive Officer",
    "State Head": "State Head",
    "PD Incharge": "Product Development In-charge",
    "Zone Incharge": "Zone In-charge",
    "etc. & equivalent posts": "etc. & equivalent posts"
  },
  B: {
    ASM: "Area Sales Manager",
    AM: "Area Manager",
    AASM: "Assistant Area Sales Manager",
    TM: "Territory Manager",
    TSM: "Territory Sales Manager",
    TBL: "Territory Business Leader",
    TL: "Team Leader",
    BE: "Business Executive",
    BMD: "Business Development Manager",
    "etc. & equivalent posts": "etc. & equivalent posts"
  },
  C: {
    ST: "Sales Trainee",
    SR: "Sales Representative",
    SO: "Sales Officer",
    SSO: "Senior Sales Officer",
    TE: "Territory Executive",
    TSR: "Territory Sales Representative",
    SE: "Sales Executive",
    SSE: "Senior Sales Executive",
    DO: "Development Officer",
    MO: "Marketing Officer",
    "MDO (Confirm Emp)": "Market Development Officer",
    Accountant: "Accountant",
    "etc. & equivalent posts": "etc. & equivalent posts"
  },
  D: {
    FA: "Field Assistant",
    FDA: "Field Development Assistant",
    FO: "Field Officer",
    MDR: "Market Development Representative",
    SCO: "Sales & Customer Officer",
    CDO: "Customer Development Officer",
    SDA: "Sales Development Assistant",
    NFA: "Nath Field Assistant",
    "MDO (Non Confirm Emp)": "Market Development Officer (Non-Confirmed Employee)",
    "etc. & equivalent posts": "etc. & equivalent posts"
  }
};

async function main() {
  let created = 0;
  let skipped = 0;
  for (const [category, group] of Object.entries(DATA)) {
    let order = 0;
    for (const [shortForm, fullForm] of Object.entries(group)) {
      const existing = await prisma.designation.findUnique({ where: { category_shortForm: { category, shortForm } } });
      if (existing) {
        skipped++;
      } else {
        await prisma.designation.create({ data: { category, shortForm, fullForm, order } });
        created++;
      }
      order++;
    }
  }
  console.log(`Done. Created ${created}, already present (skipped) ${skipped}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
