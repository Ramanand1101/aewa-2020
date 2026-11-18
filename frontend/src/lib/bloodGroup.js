// Prisma enum identifiers (A_POS, A_NEG, ...) <-> the standard "A+"/"A-"
// labels everyone actually recognises. Kept in one place since the register
// form, View Profile, the admin Users List detail row and the ID card all
// need the same mapping.
export const BLOOD_GROUPS = [
  { value: "A_POS", label: "A+" },
  { value: "A_NEG", label: "A-" },
  { value: "B_POS", label: "B+" },
  { value: "B_NEG", label: "B-" },
  { value: "AB_POS", label: "AB+" },
  { value: "AB_NEG", label: "AB-" },
  { value: "O_POS", label: "O+" },
  { value: "O_NEG", label: "O-" },
  { value: "UNKNOWN", label: "Not Found (नहीं पता)" }
];

const LABEL_BY_VALUE = Object.fromEntries(BLOOD_GROUPS.map((g) => [g.value, g.label]));

export function bloodGroupLabel(value) {
  return LABEL_BY_VALUE[value] || null;
}
