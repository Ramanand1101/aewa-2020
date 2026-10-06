// Short-form -> full-form designation names, grouped the same way as
// POST_DESIGNATIONS (postDesignations.js) so the two stay easy to cross-check.
// Used to power the Register page's Designation field autocomplete
// (<datalist>) — typing a short form or part of a full name suggests the
// matching "Short - Full" entry.
export const DESIGNATION_FULL_FORMS = {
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
    "Zone Incharge": "Zone In-charge"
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
    BMD: "Business Development Manager"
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
    Accountant: "Accountant"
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
    "MDO (Non Confirm Emp)": "Market Development Officer (Non-Confirmed Employee)"
  }
};

// Flat "Short - Full" suggestion list for the <datalist>, one per short
// form across all categories (skips the catch-all "etc. & equivalent
// posts" entries — nothing to expand there).
export const DESIGNATION_SUGGESTIONS = Object.values(DESIGNATION_FULL_FORMS).flatMap((group) =>
  Object.entries(group).map(([short, full]) => (short === full ? short : `${short} - ${full}`))
);

// "Short - Full" suggestion string -> its category (A/B/C/D), so picking a
// designation can auto-set the membership category instead of making the
// member pick it separately right after.
export const DESIGNATION_TO_CATEGORY = Object.fromEntries(
  Object.entries(DESIGNATION_FULL_FORMS).flatMap(([category, group]) =>
    Object.entries(group).map(([short, full]) => [short === full ? short : `${short} - ${full}`, category])
  )
);
