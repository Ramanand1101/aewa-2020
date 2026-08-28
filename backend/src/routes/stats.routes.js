const express = require("express");
const User = require("../models/User");
const Sahyog = require("../models/Sahyog");
const Kanyadan = require("../models/Kanyadan");
const ContactMessage = require("../models/ContactMessage");
const Newsletter = require("../models/Newsletter");
const { requireAuth, requireRole } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");

const router = express.Router();
const USER_TYPE_LIST = ["A", "B", "C", "D"];

// Powers the home page "select your user type" counters.
router.get("/", async (_req, res) => {
  const counts = {};
  for (const type of USER_TYPE_LIST) {
    counts[type] = await User.countDocuments({ userType: type, status: "active" });
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  res.json({ counts, total });
});

// Admin dashboard overview — a single call that powers the panel home page.
router.get(
  "/admin/overview",
  requireAuth,
  requireRole("district_team", "state_team", "super_admin"),
  attachDistrictScope,
  async (req, res) => {
    const scope = req.scope;
    const userFilter = scope ? { postingDistrict: { $in: scope.districtIds } } : {};
    const districtFilter = scope ? { district: { $in: scope.districtNames } } : {};
    // Messages/newsletter have no district concept, and their admin pages
    // are super_admin-only — a scoped district_team/state_team doesn't see these.
    const [
      membersActive,
      membersPending,
      membersSuspended,
      byType,
      sahyogAgg,
      kanyadanByStatus,
      messagesNew,
      messagesTotal,
      newsletterTotal,
      recentMembers,
      recentMessages
    ] = await Promise.all([
      User.countDocuments({ ...userFilter, status: "active" }),
      User.countDocuments({ ...userFilter, status: "pending" }),
      User.countDocuments({ ...userFilter, status: "suspended" }),
      User.aggregate([{ $match: userFilter }, { $group: { _id: "$userType", count: { $sum: 1 } } }]),
      Sahyog.aggregate([
        { $match: districtFilter },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            amount: { $sum: "$amountCollected" }
          }
        }
      ]),
      Kanyadan.aggregate([{ $match: districtFilter }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      scope ? Promise.resolve(0) : ContactMessage.countDocuments({ status: "new" }),
      scope ? Promise.resolve(0) : ContactMessage.countDocuments({}),
      scope ? Promise.resolve(0) : Newsletter.countDocuments({}),
      User.find({ ...userFilter, status: "pending" })
        .select("name membershipId userType postingDistrict createdAt")
        .populate({ path: "postingDistrict", select: "name" })
        .sort({ createdAt: -1 })
        .limit(5),
      scope ? Promise.resolve([]) : ContactMessage.find({}).sort({ createdAt: -1 }).limit(5)
    ]);

    const sahyog = { ongoing: 0, completed: 0, totalAmount: 0 };
    for (const row of sahyogAgg) {
      if (row._id === "ongoing") sahyog.ongoing = row.count;
      if (row._id === "completed") sahyog.completed = row.count;
      sahyog.totalAmount += row.amount || 0;
    }

    const membersByType = { A: 0, B: 0, C: 0, D: 0 };
    for (const row of byType) if (row._id) membersByType[row._id] = row.count;

    const kanyadan = {};
    for (const row of kanyadanByStatus) kanyadan[row._id] = row.count;

    res.json({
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
      recentMembers,
      recentMessages
    });
  }
);

module.exports = router;
