const express = require("express");
const User = require("../models/User");
const { attachUser, requireAuth, requireRole } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");

const router = express.Router();

const DISTRICT_POPULATE = { path: "postingDistrict", select: "name" };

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
  requireRole("district_admin", "state_admin"),
  attachDistrictScope,
  async (req, res) => {
    const { status, userType, district, role, q, page = 1, limit = 20 } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = Math.min(parseInt(limit, 10) || 20, 100);

    const filter = {};
    if (status) filter.status = status;
    if (userType) filter.userType = userType;
    if (role) filter.role = role;
    // A district_admin is hard-locked to their own district — the query
    // param is ignored for them rather than trusted.
    if (req.districtScope) filter.postingDistrict = req.districtScope.id;
    else if (district) filter.postingDistrict = district;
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
            "gender dob profession workplace address pincode state referralSource " +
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
  requireRole("district_admin", "state_admin"),
  attachDistrictScope,
  async (req, res) => {
    const filter = { status: "pending" };
    if (req.districtScope) filter.postingDistrict = req.districtScope.id;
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
  requireRole("district_admin", "state_admin"),
  attachDistrictScope,
  async (req, res) => {
    const base = req.districtScope ? { postingDistrict: req.districtScope.id } : {};
    const [activeCount, pendingCount] = await Promise.all([
      User.countDocuments({ ...base, status: "active" }),
      User.countDocuments({ ...base, status: "pending" })
    ]);
    res.json({ activeCount, pendingCount });
  }
);

router.get("/:id", async (req, res) => {
  const user = await User.findById(req.params.id).select("-passwordHash").populate(DISTRICT_POPULATE);
  if (!user) return res.status(404).json({ error: "Not found" });
  res.json({ user });
});

router.patch("/:id", attachUser, requireAuth, attachDistrictScope, async (req, res) => {
  const isSelf = req.user.id === req.params.id;
  const isAdmin = ["district_admin", "state_admin"].includes(req.user.role);
  if (!isSelf && !isAdmin) return res.status(403).json({ error: "Unauthorized" });

  // A district_admin may only manage members in their own district.
  if (isAdmin && !isSelf && req.districtScope) {
    const target = await User.findById(req.params.id).select("postingDistrict");
    if (!target || String(target.postingDistrict) !== req.districtScope.id) {
      return res.status(403).json({ error: "यह सदस्य आपके जिले का नहीं है (This member is outside your district)." });
    }
  }

  const body = { ...req.body };
  if (isSelf && !isAdmin) {
    delete body.role;
    delete body.status;
    delete body.userType;
  }
  // Only a state_admin may change roles (promote/demote admins).
  if (body.role && req.user.role !== "state_admin") delete body.role;

  const user = await User.findByIdAndUpdate(req.params.id, body, { new: true }).select("-passwordHash");
  res.json({ user });
});

// state_admin only: hard-delete a member record.
router.delete("/:id", requireAuth, requireRole("state_admin"), async (req, res) => {
  await User.findByIdAndDelete(req.params.id);
  res.json({ message: "Member deleted" });
});

// Admin-only: create a member directly (e.g. offline registration entry).
router.post("/", requireAuth, requireRole("district_admin", "state_admin"), attachDistrictScope, async (req, res) => {
  const body = { ...req.body };
  // A district_admin can only add members to their own district.
  if (req.districtScope) body.postingDistrict = req.districtScope.id;
  const user = await User.create(body);
  res.status(201).json({ user });
});

module.exports = router;
