const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");
const { withMongoIds } = require("../lib/serialize");
const { syncExpiredMemberships } = require("../lib/membership");

const router = express.Router();
const USER_TYPE_LIST = ["A", "B", "C", "D"];

// Powers the home page "select your user type" counters.
router.get("/", async (_req, res) => {
  const counts = {};
  for (const type of USER_TYPE_LIST) {
    counts[type] = await prisma.user.count({ where: { userType: type, status: "active" } });
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  res.json({ counts, total });
});

// Admin dashboard overview — one call that powers the panel home page.
router.get(
  "/admin/overview",
  requireAuth,
  requireRole("district_team", "division_team", "state_team", "super_admin"),
  attachDistrictScope,
  async (req, res) => {
    await syncExpiredMemberships(prisma);
    const scope = req.scope;
    const userWhere = scope ? { postingDistrictId: { in: scope.districtIds } } : {};
    const districtWhere = scope ? { district: { in: scope.districtNames } } : {};

    const [
      membersActive,
      membersPending,
      membersSuspended,
      byType,
      byDistrictRows,
      sahyogAgg,
      kanyadanByStatus,
      messagesNew,
      messagesTotal,
      newsletterTotal,
      recentMembers,
      recentMessages
    ] = await Promise.all([
      prisma.user.count({ where: { ...userWhere, status: "active" } }),
      prisma.user.count({ where: { ...userWhere, status: "pending" } }),
      prisma.user.count({ where: { ...userWhere, status: "suspended" } }),
      prisma.user.groupBy({ by: ["userType"], where: userWhere, _count: { _all: true } }),
      // Per-district breakdown — only meaningful for a state/division admin
      scope
        ? prisma.user.groupBy({ by: ["postingDistrictId", "status"], where: userWhere, _count: { _all: true } })
        : Promise.resolve([]),
      prisma.sahyog.groupBy({
        by: ["status"],
        where: districtWhere,
        _count: { _all: true },
        _sum: { amountCollected: true }
      }),
      prisma.kanyadan.groupBy({ by: ["status"], where: districtWhere, _count: { _all: true } }),
      scope ? Promise.resolve(0) : prisma.contactMessage.count({ where: { status: "new" } }),
      scope ? Promise.resolve(0) : prisma.contactMessage.count(),
      scope ? Promise.resolve(0) : prisma.newsletter.count(),
      prisma.user.findMany({
        where: { ...userWhere, status: "pending" },
        select: {
          id: true, name: true, membershipId: true, userType: true, createdAt: true,
          postingDistrict: { select: { id: true, name: true } }
        },
        orderBy: { createdAt: "desc" },
        take: 5
      }),
      scope
        ? Promise.resolve([])
        : prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 5 })
    ]);

    const sahyog = { ongoing: 0, completed: 0, totalAmount: 0 };
    for (const row of sahyogAgg) {
      if (row.status === "ongoing") sahyog.ongoing = row._count._all;
      if (row.status === "completed") sahyog.completed = row._count._all;
      sahyog.totalAmount += row._sum.amountCollected || 0;
    }

    const membersByType = { A: 0, B: 0, C: 0, D: 0 };
    for (const row of byType) if (row.userType) membersByType[row.userType] = row._count._all;

    const kanyadan = {};
    for (const row of kanyadanByStatus) kanyadan[row.status] = row._count._all;

    // District-wise member counts for a state / division admin's overview.
    let byDistrict = [];
    if (scope && byDistrictRows.length) {
      const districts = await prisma.district.findMany({
        where: { id: { in: scope.districtIds } },
        select: { id: true, name: true }
      });
      const nameOf = Object.fromEntries(districts.map((d) => [d.id, d.name]));
      const map = {};
      for (const id of scope.districtIds) map[id] = { district: nameOf[id] || "—", active: 0, pending: 0, total: 0 };
      for (const row of byDistrictRows) {
        const m = map[row.postingDistrictId];
        if (!m) continue;
        if (row.status === "active") m.active += row._count._all;
        if (row.status === "pending") m.pending += row._count._all;
        m.total += row._count._all;
      }
      byDistrict = Object.values(map).sort((a, b) => b.total - a.total);
    }

    res.json({
      scope: scope ? { state: scope.state || null, division: scope.division || null, districtCount: scope.districtIds.length } : null,
      byDistrict,
      members: {
        active: membersActive,
        pending: membersPending,
        suspended: membersSuspended,
        total: membersActive + membersPending + membersSuspended,
        byType: membersByType
      },
      sahyog,
      kanyadan,
      messages: { new: messagesNew, total: messagesTotal },
      newsletter: { total: newsletterTotal },
      recentMembers: withMongoIds(recentMembers),
      recentMessages: withMongoIds(recentMessages)
    });
  }
);

module.exports = router;
