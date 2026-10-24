const express = require("express");
const prisma = require("../prisma");
const { attachUser, requireAuth, requireRole, PERMISSION_KEYS } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");
const { withMongoIds, ci, mapUserWrite } = require("../lib/serialize");
const { syncExpiredMemberships } = require("../lib/membership");
const { sendWelcomeEmail } = require("../lib/mailer");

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
router.get("/admin/all", requireAuth, requireRole(...ADMIN_ROLES), attachDistrictScope, async (req, res) => {
  await syncExpiredMemberships(prisma);
  const { status, userType, district, division, role, q, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = Math.min(parseInt(limit, 10) || 20, 100);

  const where = {};
  if (status) where.status = status;
  if (userType) where.userType = userType;
  if (role) where.role = role;

  // A `division` filter narrows to that division's districts, resolved here
  // (Prisma has no cross-table where-on-relation-field for a plain string
  // column) and then intersected with whatever scope/district filter applies.
  let divisionDistrictIds = null;
  if (division) {
    const rows = await prisma.district.findMany({ where: { division }, select: { id: true } });
    divisionDistrictIds = rows.map((r) => r.id);
  }

  if (req.scope) {
    let allowed = district && req.scope.districtIds.includes(district) ? [district] : req.scope.districtIds;
    if (divisionDistrictIds) allowed = allowed.filter((id) => divisionDistrictIds.includes(id));
    where.postingDistrictId = { in: allowed };
  } else if (district) {
    where.postingDistrictId = district;
  } else if (divisionDistrictIds) {
    where.postingDistrictId = { in: divisionDistrictIds };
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

// Admin-only: members awaiting approval (includes members whose renewal
// lapsed and were auto-moved to pending — see syncExpiredMemberships).
router.get("/admin/pending", requireAuth, requireRole(...ADMIN_ROLES), attachDistrictScope, async (req, res) => {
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

router.get("/admin/summary", requireAuth, requireRole(...ADMIN_ROLES), attachDistrictScope, async (req, res) => {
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

  const user = await prisma.user.findUnique({ where: { id: req.params.id }, include: DISTRICT_INCLUDE });
  if (!user) return res.status(404).json({ error: "Not found" });

  if (isAdmin && !isSelf && req.scope && !req.scope.districtIds.includes(String(user.postingDistrictId))) {
    return res.status(403).json({ error: "यह सदस्य आपके क्षेत्र का नहीं है (This member is outside your area)." });
  }
  res.json({ user: withMongoIds(stripHash(user)) });
});

router.patch("/:id", attachUser, requireAuth, attachDistrictScope, async (req, res) => {
  const isSelf = req.user.id === req.params.id;
  const isAdmin = ADMIN_ROLES.includes(req.user.role);
  if (!isSelf && !isAdmin) return res.status(403).json({ error: "Unauthorized" });

  if (isAdmin && !isSelf && req.scope) {
    const target = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: { postingDistrictId: true }
    });
    if (!target || !req.scope.districtIds.includes(String(target.postingDistrictId))) {
      return res.status(403).json({ error: "यह सदस्य आपके क्षेत्र का नहीं है (This member is outside your area)." });
    }
  }

  const body = mapUserWrite(req.body);
  if (isSelf && !isAdmin) {
    delete body.role;
    delete body.status;
    delete body.userType;
    delete body.division;
  }
  if (req.user.role !== "super_admin") {
    if (body.role) delete body.role;
    if ("division" in body) delete body.division;
  }

  if (body.role && ["division_team", "state_team"].includes(body.role)) {
    const target = await prisma.user.findUnique({ where: { id: req.params.id }, select: { role: true, permissions: true } });
    if (target && target.role !== body.role && (!target.permissions || target.permissions.length === 0)) {
      body.permissions = DEFAULT_TEAM_PERMISSIONS;
    }
  }

  // Only an admin-triggered approval (pending -> active) is a "welcome"
  // moment worth emailing — fetch the prior status first so a renewal (an
  // already-active member paying vyawastha, handled over in
  // payments.routes.js) or any other field edit doesn't re-fire it.
  const wasPending =
    body.status === "active" ? (await prisma.user.findUnique({ where: { id: req.params.id }, select: { status: true } }))?.status === "pending" : false;

  try {
    const user = await prisma.user.update({ where: { id: req.params.id }, data: body });
    if (wasPending && user.email) {
      sendWelcomeEmail({ to: user.email, name: user.name, membershipId: user.membershipId }).catch((err) =>
        console.error("[Users] welcome email failed:", err)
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
  // A member's Payment rows (registration/donation/vyawastha) reference them
  // by userId with no cascade — delete those first or this fails with a
  // foreign-key violation for any member who has ever made a payment.
  await prisma.payment.deleteMany({ where: { userId: req.params.id } });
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
