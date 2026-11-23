const express = require("express");
const prisma = require("../prisma");
const { attachUser, requireAuth, requireRole, requireAnyPermission, PERMISSION_KEYS } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");
const { withMongoIds, ci, mapUserWrite } = require("../lib/serialize");
const { syncExpiredMemberships, nextExpiryDate } = require("../lib/membership");
const { sendWelcomeEmail, sendRegistrationRejectedEmail } = require("../lib/mailer");
const { isUndecidedRegistration } = require("../lib/registrationReview");

const router = express.Router();

const DISTRICT_INCLUDE = { postingDistrict: { select: { id: true, name: true } } };
const DISTRICT_BLOCK_INCLUDE = {
  postingDistrict: { select: { id: true, name: true } },
  postingBlock: { select: { id: true, name: true } },
  // The registration Payment row's serial number — for the "Download Receipt"
  // button on this list, which prints it in the receipt's Sr. No. slot.
  payments: {
    where: { purpose: "registration" },
    select: { srNo: true },
    orderBy: { createdAt: "asc" },
    take: 1
  }
};
const ADMIN_ROLES = ["district_team", "division_team", "state_team", "super_admin"];
// A freshly-promoted division/state team member otherwise sees an empty
// sidebar (just Overview) until a super_admin separately visits Access
// Control — give them working day-to-day access out of the box; a super
// admin can still fine-tune (or take away) permissions there afterwards.
const DEFAULT_TEAM_PERMISSIONS = ["members", "users-list", "sahyog", "sahyog-list", "kanyadan", "campaigns"];

const ROLES = ["member", "district_team", "division_team", "state_team", "super_admin"];
const MEMBER_STATUSES = ["pending", "active", "suspended"];

// What PATCH /:id may write, per actor. Everything else — permissions
// (their own endpoint), membershipId, validUntil, payment proof, contribution
// dates, timestamps — is never writable through it.
const PROFILE_FIELDS = [
  "name", "fatherOrHusbandName", "email", "phone", "designation", "companyName", "headQuarter", "subHeadquarter",
  "address", "pincode", "nomineeName", "nomineeRelation", "nomineeMobile", "gender", "bloodGroup", "dob", "profilePhotoUrl"
];
// A member's own posting location only decides which district team looks
// after them, so they may update it. For a team admin the same columns ARE
// their jurisdiction (see districtScope.js) — only super_admin moves those.
const LOCATION_FIELDS = ["state", "postingDistrict", "postingBlock"];

function editableUserFields({ actorRole, isSelf }) {
  if (actorRole === "super_admin") return [...PROFILE_FIELDS, ...LOCATION_FIELDS, "status", "role", "division", "userType"];
  if (isSelf) return actorRole === "member" ? [...PROFILE_FIELDS, ...LOCATION_FIELDS] : PROFILE_FIELDS;
  if (actorRole === "district_team") return ["status"]; // district team approves/suspends members in their own district
  return []; // division_team / state_team: view only, can't change a member's status
}

// Is `value` just the field's current value sent back unchanged?
function sameAsCurrent(user, key, value) {
  const current = key === "postingDistrict" ? user.postingDistrictId : key === "postingBlock" ? user.postingBlockId : user[key];
  const norm = (v) => {
    if (v === null || v === undefined) return "";
    if (v instanceof Date) return v.toISOString();
    if (Array.isArray(v)) return JSON.stringify([...v].map(String).sort());
    return String(v);
  };
  if (current instanceof Date && value) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toISOString() === current.toISOString();
  }
  return norm(current) === norm(value);
}

// Reading member records (lists, full profiles) is for admins granted the
// Members or Users List area — the same two sidebar entries that show them.
const MEMBER_READ_PERMISSIONS = ["members", "users-list"];
const canManageMembers = requireAnyPermission(...MEMBER_READ_PERMISSIONS);

const stripHash = (u) => {
  if (u) delete u.passwordHash;
  return u;
};

// Public: paginated, filterable member directory (no sensitive fields exposed).
router.get("/", async (req, res) => {
  const { userType, district, q, page = 1, limit = 20 } = req.query;
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = Math.min(parseInt(limit, 10) || 20, 50);

  // Public directory: active members only (team/admin accounts excluded).
  const where = { status: "active", role: "member" };
  if (userType) where.userType = userType;
  if (district) where.postingDistrictId = district;
  // Search: a 10-digit value is a mobile (matched exactly, no enumeration);
  // anything else is a name substring.
  const query = (q || "").trim();
  if (query) {
    if (/^\d{10}$/.test(query)) where.phone = query;
    else where.name = { contains: query, mode: "insensitive" };
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true, name: true, membershipId: true, userType: true, joinedAt: true, createdAt: true,
        postingDistrict: { select: { id: true, name: true } },
        postingBlock: { select: { name: true } }
      },
      orderBy: { joinedAt: "desc" },
      skip: (pageNum - 1) * limitNum,
      take: limitNum
    }),
    prisma.user.count({ where })
  ]);

  res.json({ users: withMongoIds(users), total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

// Admin-only: full member list across every status, filterable + paginated.
router.get("/admin/all", requireAuth, requireRole(...ADMIN_ROLES), canManageMembers, attachDistrictScope, async (req, res) => {
  await syncExpiredMemberships(prisma);
  const { status, userType, district, division, state, role, q, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = Math.min(parseInt(limit, 10) || 20, 100);

  const where = {};
  if (status) where.status = status;
  if (userType) where.userType = userType;
  if (role) where.role = role;

  // A `state`/`division` filter narrows to those districts, resolved here
  // (Prisma has no cross-table where-on-relation-field for a plain string
  // column) and then intersected with whatever scope/district filter applies.
  let locationDistrictIds = null;
  if (state || division) {
    const locationWhere = {};
    if (state) locationWhere.state = state;
    if (division) locationWhere.division = division;
    const rows = await prisma.district.findMany({ where: locationWhere, select: { id: true } });
    locationDistrictIds = rows.map((r) => r.id);
  }

  if (req.scope) {
    let allowed = district && req.scope.districtIds.includes(district) ? [district] : req.scope.districtIds;
    if (locationDistrictIds) allowed = allowed.filter((id) => locationDistrictIds.includes(id));
    where.postingDistrictId = { in: allowed };
  } else if (district) {
    where.postingDistrictId = district;
  } else if (locationDistrictIds) {
    where.postingDistrictId = { in: locationDistrictIds };
  }
  if (ci(q)) {
    where.OR = [
      { name: ci(q) },
      { membershipId: ci(q) },
      { email: ci(q) },
      { phone: ci(q) },
      { pan: ci(q) }
    ];
  }

  // Date range filters "Registered" (joinedAt, the same field the Users
  // List table shows) — dateTo is inclusive of the whole day picked.
  if (dateFrom || dateTo) {
    where.joinedAt = {};
    if (dateFrom) where.joinedAt.gte = new Date(dateFrom);
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      where.joinedAt.lte = end;
    }
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: DISTRICT_BLOCK_INCLUDE,
      orderBy: { createdAt: "desc" },
      skip: (pageNum - 1) * limitNum,
      take: limitNum
    }),
    prisma.user.count({ where })
  ]);

  res.json({
    users: withMongoIds(users.map(stripHash)),
    total,
    page: pageNum,
    pages: Math.ceil(total / limitNum)
  });
});

// Admin-only: per-district member counts for the current filters (district
// itself excluded) — e.g. with Division=Ayodhya and District=All, shows how
// the division's total splits across its districts instead of one combined
// number.
router.get("/admin/district-counts", requireAuth, requireRole(...ADMIN_ROLES), canManageMembers, attachDistrictScope, async (req, res) => {
  await syncExpiredMemberships(prisma);
  const { status, userType, division, state, role, q, dateFrom, dateTo } = req.query;

  const where = {};
  if (status) where.status = status;
  if (userType) where.userType = userType;
  if (role) where.role = role;

  let locationDistrictIds = null;
  if (state || division) {
    const locationWhere = {};
    if (state) locationWhere.state = state;
    if (division) locationWhere.division = division;
    const rows = await prisma.district.findMany({ where: locationWhere, select: { id: true } });
    locationDistrictIds = rows.map((r) => r.id);
  }

  if (req.scope) {
    let allowed = req.scope.districtIds;
    if (locationDistrictIds) allowed = allowed.filter((id) => locationDistrictIds.includes(id));
    where.postingDistrictId = { in: allowed };
  } else if (locationDistrictIds) {
    where.postingDistrictId = { in: locationDistrictIds };
  }
  if (ci(q)) {
    where.OR = [
      { name: ci(q) },
      { membershipId: ci(q) },
      { email: ci(q) },
      { phone: ci(q) },
      { pan: ci(q) }
    ];
  }
  if (dateFrom || dateTo) {
    where.joinedAt = {};
    if (dateFrom) where.joinedAt.gte = new Date(dateFrom);
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      where.joinedAt.lte = end;
    }
  }

  const rows = await prisma.user.groupBy({ by: ["postingDistrictId"], where, _count: { _all: true } });
  const districtIds = rows.map((r) => r.postingDistrictId).filter(Boolean);
  const districts = await prisma.district.findMany({ where: { id: { in: districtIds } }, select: { id: true, name: true } });
  const nameById = Object.fromEntries(districts.map((d) => [d.id, d.name]));
  const counts = rows
    .filter((r) => r.postingDistrictId)
    .map((r) => ({ districtId: r.postingDistrictId, name: nameById[r.postingDistrictId] || "—", count: r._count._all }))
    .sort((a, b) => b.count - a.count);

  res.json({ counts });
});

// Admin-only: members awaiting approval (includes members whose renewal
// lapsed and were auto-moved to pending — see syncExpiredMemberships).
router.get("/admin/pending", requireAuth, requireRole(...ADMIN_ROLES), canManageMembers, attachDistrictScope, async (req, res) => {
  await syncExpiredMemberships(prisma);
  const where = { status: "pending" };
  if (req.scope) where.postingDistrictId = { in: req.scope.districtIds };
  const users = await prisma.user.findMany({
    where,
    select: {
      id: true, name: true, membershipId: true, userType: true, joinedAt: true, validUntil: true, phone: true, email: true,
      postingDistrict: { select: { id: true, name: true } }
    },
    orderBy: { joinedAt: "desc" },
    take: 200
  });
  res.json({ users: withMongoIds(users) });
});

router.get("/admin/summary", requireAuth, requireRole(...ADMIN_ROLES), canManageMembers, attachDistrictScope, async (req, res) => {
  await syncExpiredMemberships(prisma);
  const base = req.scope ? { postingDistrictId: { in: req.scope.districtIds } } : {};
  const [activeCount, pendingCount] = await Promise.all([
    prisma.user.count({ where: { ...base, status: "active" } }),
    prisma.user.count({ where: { ...base, status: "pending" } })
  ]);
  res.json({ activeCount, pendingCount });
});

// super_admin only: list the admin accounts (for access control) …
router.get("/admin/team", requireAuth, requireRole("super_admin"), async (_req, res) => {
  const admins = await prisma.user.findMany({
    where: { role: { in: ["district_team", "division_team", "state_team"] } },
    select: {
      id: true, name: true, email: true, phone: true, role: true, permissions: true,
      state: true, division: true, membershipId: true,
      postingDistrict: { select: { id: true, name: true } }
    },
    orderBy: { createdAt: "desc" }
  });
  res.json({ admins: withMongoIds(admins), permissionKeys: PERMISSION_KEYS });
});

// Full member record — self, or an admin who's in scope for that member.
router.get("/:id", attachUser, attachDistrictScope, async (req, res) => {
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });
  const isSelf = req.user.id === req.params.id;
  const isAdmin = ADMIN_ROLES.includes(req.user.role);
  if (!isSelf && !isAdmin) return res.status(403).json({ error: "Forbidden" });
  if (!isSelf && req.user.role !== "super_admin") {
    const me = await prisma.user.findUnique({ where: { id: req.user.id }, select: { permissions: true } });
    if (!MEMBER_READ_PERMISSIONS.some((k) => (me?.permissions || []).includes(k))) {
      return res.status(403).json({ error: "You don't have permission to manage this section." });
    }
  }

  const user = await prisma.user.findUnique({ where: { id: req.params.id }, include: DISTRICT_INCLUDE });
  if (!user) return res.status(404).json({ error: "Not found" });

  if (isAdmin && !isSelf && req.scope && !req.scope.districtIds.includes(String(user.postingDistrictId))) {
    return res.status(403).json({ error: "यह सदस्य आपके क्षेत्र का नहीं है (This member is outside your area)." });
  }
  res.json({ user: withMongoIds(stripHash(user)) });
});

router.patch("/:id", requireAuth, attachDistrictScope, async (req, res) => {
  // Role/permissions come from the DB, not the (up to 30-day-old) token, so a
  // demoted admin can't keep using a stale role to write other members.
  const actor = await prisma.user.findUnique({ where: { id: req.user.id }, select: { role: true, permissions: true } });
  if (!actor) return res.status(401).json({ error: "Unauthorized" });
  const isSelf = req.user.id === req.params.id;
  const isAdmin = ADMIN_ROLES.includes(actor.role);
  if (!isSelf && !isAdmin) return res.status(403).json({ error: "Unauthorized" });

  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) return res.status(404).json({ error: "Not found" });

  if (isAdmin && !isSelf && actor.role !== "super_admin") {
    if (!req.scope || !req.scope.districtIds.includes(String(target.postingDistrictId))) {
      return res.status(403).json({ error: "यह सदस्य आपके क्षेत्र का नहीं है (This member is outside your area)." });
    }
    // A team admin manages members, not other admins' accounts.
    if (target.role !== "member") {
      return res.status(403).json({ error: "केवल सुपर एडमिन ही टीम खातों को बदल सकते हैं (Only a super admin can change team accounts)." });
    }
    if (!(actor.permissions || []).includes("members")) {
      return res.status(403).json({ error: "You don't have permission to manage this section." });
    }
  }

  const allowed = editableUserFields({ actorRole: actor.role, isSelf });
  const incoming = req.body || {};
  // Anything outside the allow-list is refused rather than silently dropped
  // — unless it's just the current value echoed back (the profile form
  // sends state/postingDistrict unchanged for team admins too).
  const forbidden = Object.keys(incoming).filter((k) => !allowed.includes(k) && !sameAsCurrent(target, k, incoming[k]));
  if (forbidden.length) {
    return res.status(403).json({ error: `These fields can't be changed here: ${forbidden.join(", ")}`, fields: forbidden });
  }

  const body = mapUserWrite(Object.fromEntries(Object.entries(incoming).filter(([k]) => allowed.includes(k))));
  // An admin can't suspend or demote their own account — one click would
  // lock them (possibly the only super admin) out of the admin panel.
  if (isSelf && isAdmin && ((body.status !== undefined && body.status !== target.status) || (body.role !== undefined && body.role !== target.role))) {
    return res.status(403).json({
      error: "आप अपना खुद का स्टेटस या रोल नहीं बदल सकते। (You can't change your own status or role.)"
    });
  }
  if (body.status !== undefined && !MEMBER_STATUSES.includes(body.status)) {
    return res.status(400).json({ error: "Invalid status." });
  }
  if (body.role !== undefined && !ROLES.includes(body.role)) {
    return res.status(400).json({ error: "Invalid role." });
  }

  if (body.role && ["division_team", "state_team"].includes(body.role)) {
    if (target.role !== body.role && (!target.permissions || target.permissions.length === 0)) {
      body.permissions = DEFAULT_TEAM_PERMISSIONS;
    }
  }

  // Only an admin-triggered approval (pending -> active) is a "welcome"
  // moment worth emailing — fetch the prior status first so a renewal (an
  // already-active member paying vyawastha, handled over in
  // payments.routes.js) or any other field edit doesn't re-fire it.
  const wasPending = body.status === "active" && target.status === "pending";
  // Suspending a brand-new registration that was never approved is a
  // rejection — the applicant hears about it (an active member being
  // suspended is a different situation and gets no email here).
  const rejectedRegistration = body.status === "suspended" && isUndecidedRegistration(target);

  // Approving a lapsed member is how an admin accepts their renewal — start
  // the next cover cycle, or the expiry sweep would put them straight back
  // to pending. A brand-new signup's validUntil is already in the future.
  if (wasPending && (!target.validUntil || target.validUntil < new Date())) {
    body.validUntil = nextExpiryDate();
  }

  try {
    const user = await prisma.user.update({ where: { id: req.params.id }, data: body });
    if (wasPending && user.email) {
      sendWelcomeEmail({ to: user.email, name: user.name, membershipId: user.membershipId, validUntil: user.validUntil }).catch((err) =>
        console.error("[Users] welcome email failed:", err)
      );
    }
    if (rejectedRegistration && user.email) {
      sendRegistrationRejectedEmail({ to: user.email, name: user.name }).catch((err) =>
        console.error("[Users] rejection email failed:", err)
      );
    }
    res.json({ user: withMongoIds(stripHash(user)) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

// super_admin only: hard-delete a member record.
router.delete("/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  if (req.params.id === req.user.id) {
    return res.status(403).json({ error: "आप अपना खुद का खाता नहीं हटा सकते। (You can't delete your own account.)" });
  }
  // Payment rows are the financial record (receipt Sr. Nos., amounts,
  // transaction IDs) — they're never deleted along with a member. A member
  // with any payment on file can't be hard-deleted (Payment.userId has no
  // cascade, so the delete would fail anyway); suspend them instead, which
  // keeps the history and blocks their access.
  const payments = await prisma.payment.count({ where: { userId: req.params.id } });
  if (payments > 0) {
    return res.status(409).json({
      error:
        "इस सदस्य के भुगतान रिकॉर्ड हैं, इसलिए इन्हें हटाया नहीं जा सकता — कृपया निलंबित (Suspend) करें। " +
        "(This member has payment records and can't be deleted — suspend them instead.)"
    });
  }
  await prisma.user.deleteMany({ where: { id: req.params.id } });
  res.json({ message: "Member deleted" });
});

// super_admin only: set which feature areas one admin may manage.
router.patch("/:id/permissions", requireAuth, requireRole("super_admin"), async (req, res) => {
  const list = Array.isArray(req.body.permissions) ? req.body.permissions : [];
  const permissions = [...new Set(list.filter((p) => PERMISSION_KEYS.includes(p)))];
  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { permissions },
      select: { id: true, name: true, role: true, permissions: true }
    });
    res.json({ user: withMongoIds(user) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

// Admin-only: create a member directly (e.g. offline registration entry).
router.post("/", requireAuth, requireRole(...ADMIN_ROLES), attachDistrictScope, async (req, res) => {
  const body = mapUserWrite(req.body);
  if (req.scope) {
    if (req.user.role === "district_team") {
      body.postingDistrictId = req.scope.districtIds[0];
    } else if (!body.postingDistrictId || !req.scope.districtIds.includes(String(body.postingDistrictId))) {
      return res.status(400).json({ error: "कृपया अपने राज्य के अंदर का जिला चुनें (Please pick a district within your state)." });
    }
  }
  const user = await prisma.user.create({ data: body });
  res.status(201).json({ user: withMongoIds(stripHash(user)) });
});

module.exports = router;
