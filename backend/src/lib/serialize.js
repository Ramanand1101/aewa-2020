// The frontend was written against Mongoose and reads `_id` everywhere (list
// keys, PATCH/DELETE targets, district dropdown values) and expects populated
// relations as nested objects. Prisma returns `id` and `postingDistrictId` +
// an included `postingDistrict` object. This helper walks a result and adds an
// `_id` alias (mirroring `id`) on every object so responses stay drop-in
// compatible — no frontend changes needed.
function withMongoIds(value) {
  if (Array.isArray(value)) return value.map(withMongoIds);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = withMongoIds(v);
    if (typeof out.id === "string" && out._id === undefined) out._id = out.id;
    return out;
  }
  return value;
}

// Case-insensitive "contains" filter, or undefined when q is blank — the
// Prisma equivalent of the old `{ $regex: q, $options: "i" }`.
function ci(q) {
  const s = (q || "").trim();
  return s ? { contains: s, mode: "insensitive" } : undefined;
}

// Normalise a User create/update body coming from the frontend (which still
// speaks the old Mongoose shape): rename the relation fields to their FK
// columns, coerce dob/amount, and drop keys Prisma won't accept.
function mapUserWrite(body = {}) {
  const b = { ...body };
  delete b._id;
  delete b.id;
  delete b.__v;
  delete b.createdAt;
  delete b.updatedAt;
  delete b.passwordHash; // never mass-assignable through PATCH

  // These columns are registration's own payment proof — nothing else may
  // ever write them again (that's exactly what let a later donation/vyawastha
  // upload silently overwrite and permanently lose a member's registration
  // proof). Every other payment purpose goes through POST /api/payments
  // instead, which creates its own Payment row and never touches these.
  delete b.paymentScreenshotUrl;
  delete b.paymentTransactionId;
  delete b.paymentAmount;
  delete b.paymentOcrVerified;
  delete b.paymentBankVerified;

  if ("postingDistrict" in b) {
    b.postingDistrictId = b.postingDistrict || null;
    delete b.postingDistrict;
  }
  if ("postingBlock" in b) {
    b.postingBlockId = b.postingBlock || null;
    delete b.postingBlock;
  }
  if (b.postingDistrictId === "") b.postingDistrictId = null;
  if (b.postingBlockId === "") b.postingBlockId = null;

  // bloodGroup is an optional enum — "" isn't a valid Prisma enum value, so
  // treat it as "clear it". gender is required, so an empty submission just
  // means "leave it alone" rather than trying to null out a non-nullable column.
  if (b.bloodGroup === "") b.bloodGroup = null;
  if (b.gender === "") delete b.gender;

  if (typeof b.dob === "string" && b.dob) b.dob = new Date(b.dob);
  if (b.paymentAmount !== undefined && b.paymentAmount !== null && b.paymentAmount !== "") {
    b.paymentAmount = Number(b.paymentAmount);
  }
  return b;
}

module.exports = { withMongoIds, ci, mapUserWrite };
