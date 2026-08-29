const express = require("express");
const User = require("../models/User");
const { attachUser, requireAuth, requireRole, PERMISSION_KEYS } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");

const router = express.Router();

const DISTRICT_POPULATE = { path: "postingDistrict", select: "name" };
const ADMIN_ROLES = ["district_team", "state_team", "super_admin"];

// Public: paginated, filterable member directory (no sensitive fields exposed).
router.get("/", async (req, res) => {
  const { userType, district, q, page = 1, limit = 20 } = req.query;
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = Math.min(parseInt(limit, 10) || 20, 50);

  const filter = { status: "active" };
  if (userType) filter.userType = userType;
  if (district) filter.postingDistrict = district;
  if (q) filter.name = { $regex: q, $options: "i" };

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name membershipId userType postingDistrict joinedAt")
      .populate(DISTRICT_POPULATE)
      .sort({ joinedAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    User.countDocuments(filter)
  ]);

  res.json({ users, total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

// Admin-only: full member list across every status, filterable + paginated.
router.get(
  "/admin/all",
  requireAuth,
  requireRole(...ADMIN_ROLES),
  attachDistrictScope,
  async (req, res) => {
    const { status, userType, district, role, q, page = 1, limit = 20 } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = Math.min(parseInt(limit, 10) || 20, 100);

    const filter = {};
    if (status) filter.status = status;
    if (userType) filter.userType = userType;
    if (role) filter.role = role;
    // district_team/state_team are hard-locked to their scope — the query
    // param is ignored for them rather than trusted, though a state_team
    // admin may still narrow within their own scope via the param.
    if (req.scope) {
      filter.postingDistrict = district && req.scope.districtIds.includes(district)
        ? district
        : { $in: req.scope.districtIds };
    } else if (district) {
      filter.postingDistrict = district;
    }
    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { membershipId: { $regex: q, $options: "i" } },
        { email: { $regex: q, $options: "i" } },
        { phone: { $regex: q, $options: "i" } },
        { aadhaarNumber: { $regex: q, $options: "i" } }
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select(
          "name fatherOrHusbandName membershipId aadhaarNumber userType role status email phone " +
            "gender dob profession workplace designation headQuarter companyName address pincode state referralSource " +
            "nomineeName nomineeRelation nomineeMobile " +
            "postingDistrict postingBlock joinedAt createdAt " +
            "paymentScreenshotUrl paymentTransactionId paymentAmount paymentOcrVerified"
        )
        .populate([
          { path: "postingDistrict", select: "name" },
          { path: "postingBlock", select: "name" }
        ])
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      User.countDocuments(filter)
    ]);

    res.json({ users, total, page: pageNum, pages: Math.ceil(total / limitNum) });
  }
);

// Admin-only: members awaiting approval (the public GET / above only ever
// returns status:"active" members, so admins need a dedicated endpoint).
router.get(
  "/admin/pending",
  requireAuth,
  requireRole(...ADMIN_ROLES),
  attachDistrictScope,
  async (req, res) => {
    const filter = { status: "pending" };
    if (req.scope) filter.postingDistrict = { $in: req.scope.districtIds };
    const users = await User.find(filter)
      .select("name membershipId userType postingDistrict joinedAt")
      .populate(DISTRICT_POPULATE)
      .sort({ joinedAt: -1 })
      .limit(200);
    res.json({ users });
  }
);

router.get(
  "/admin/summary",
  requireAuth,
  requireRole(...ADMIN_ROLES),
  attachDistrictScope,
  async (req, res) => {
    const base = req.scope ? { postingDistrict: { $in: req.scope.districtIds } } : {};
    const [activeCount, pendingCount] = await Promise.all([
      User.countDocuments({ ...base, status: "active" }),
      User.countDocuments({ ...base, status: "pending" })
    ]);
    res.json({ activeCount, pendingCount });
  }
);

// Full member record — self, or an admin who's in scope for that member.
router.get("/:id", attachUser, attachDistrictScope, async (req, res) => {
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });
  const isSelf = req.user.id === req.params.id;
  const isAdmin = ADMIN_ROLES.includes(req.user.role);
  if (!isSelf && !isAdmin) return res.status(403).json({ error: "Forbidden" });

  const user = await User.findById(req.params.id).select("-passwordHash").populate(DISTRICT_POPULATE);
  if (!user) return res.status(404).json({ error: "Not found" });

  if (isAdmin && !isSelf && req.scope && !req.scope.districtIds.includes(String(user.postingDistrict))) {
    return res.status(403).json({ error: "यह सदस्य आपके क्षेत्र का नहीं है (This member is outside your area)." });
  }
  res.json({ user });
});

router.patch("/:id", attachUser, requireAuth, attachDistrictScope, async (req, res) => {
  const isSelf = req.user.id === req.params.id;
  const isAdmin = ADMIN_ROLES.includes(req.user.role);
  if (!isSelf && !isAdmin) return res.status(403).json({ error: "Unauthorized" });

  // A district_team/state_team admin may only manage members in their scope.
  if (isAdmin && !isSelf && req.scope) {
    const target = await User.findById(req.params.id).select("postingDistrict");
    if (!target || !req.scope.districtIds.includes(String(target.postingDistrict))) {
      return res.status(403).json({ error: "यह सदस्य आपके क्षेत्र का नहीं है (This member is outside your area)." });
    }
  }

  const body = { ...req.body };
  if (isSelf && !isAdmin) {
    delete body.role;
    delete body.status;
    delete body.userType;
  }
  // Only a super_admin may change roles (promote/demote admins).
  if (body.role && req.user.role !== "super_admin") delete body.role;

  const user = await User.findByIdAndUpdate(req.params.id, body, { new: true }).select("-passwordHash");
  res.json({ user });
});

// super_admin only: hard-delete a member record.
router.delete("/:id", requireAuth, requireRole("super_admin"), async (req, res) => {
  await User.findByIdAndDelete(req.params.id);
  res.json({ message: "Member deleted" });
});

// super_admin only: list the admin accounts (for access control) …
router.get("/admin/team", requireAuth, requireRole("super_admin"), async (_req, res) => {
  const admins = await User.find({ role: { $in: ["district_team", "state_team"] } })
    .select("name email phone role permissions postingDistrict state membershipId")
    .populate({ path: "postingDistrict", select: "name" })
    .sort({ createdAt: -1 });
  res.json({ admins, permissionKeys: PERMISSION_KEYS });
});

// … and set which feature areas one admin may manage.
router.patch("/:id/permissions", requireAuth, requireRole("super_admin"), async (req, res) => {
  const list = Array.isArray(req.body.permissions) ? req.body.permissions : [];
  const permissions = [...new Set(list.filter((p) => PERMISSION_KEYS.includes(p)))];
  const user = await User.findByIdAndUpdate(req.params.id, { permissions }, { new: true }).select(
    "name role permissions"
  );
  if (!user) return res.status(404).json({ error: "Not found" });
  res.json({ user });
});

// Admin-only: create a member directly (e.g. offline registration entry).
router.post("/", requireAuth, requireRole(...ADMIN_ROLES), attachDistrictScope, async (req, res) => {
  const body = { ...req.body };
  if (req.scope) {
    // district_team can only add to their single district; state_team must
    // name a district that's actually inside their state.
    if (req.user.role === "district_team") {
      body.postingDistrict = req.scope.districtIds[0];
    } else if (!body.postingDistrict || !req.scope.districtIds.includes(String(body.postingDistrict))) {
      return res.status(400).json({ error: "कृपया अपने राज्य के अंदर का जिला चुनें (Please pick a district within your state)." });
    }
  }
  const user = await User.create(body);
  res.status(201).json({ user });
});

module.exports = router;
