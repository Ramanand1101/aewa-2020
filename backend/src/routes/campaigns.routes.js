const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole, requirePermission } = require("../middleware/auth");
const { attachDistrictScope } = require("../middleware/districtScope");
const { saveImage, deleteImage } = require("../config/storage");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const ADMIN_ROLES = ["district_team", "division_team", "state_team", "super_admin"];
// Creating/closing/deleting a campaign controls what appears on the public
// home page — kept super_admin only, same as Home Edit. Viewing (below) is
// open to any admin with the "campaigns" permission, scoped to their area.
const adminOnly = [requireAuth, requireRole("super_admin")];

function raisedAmount(payments) {
  return payments.reduce((sum, p) => sum + (p.amount || 0), 0);
}

// Public: active campaigns for the home page / member dashboards, each with
// its running total raised.
router.get("/", async (_req, res) => {
  const campaigns = await prisma.campaign.findMany({
    where: { status: "active" },
    orderBy: { createdAt: "desc" },
    include: { payments: { select: { amount: true } } }
  });
  const withTotals = campaigns.map(({ payments, ...c }) => ({ ...c, raisedAmount: raisedAmount(payments) }));
  res.json({ campaigns: withMongoIds(withTotals) });
});

// Public: one campaign's detail (the donate page).
router.get("/:id", async (req, res) => {
  const c = await prisma.campaign.findUnique({
    where: { id: req.params.id },
    include: { payments: { select: { amount: true } } }
  });
  if (!c) return res.status(404).json({ error: "Not found" });
  const { payments, ...rest } = c;
  res.json({ campaign: withMongoIds({ ...rest, raisedAmount: raisedAmount(payments) }) });
});

// Admin: every campaign (including closed ones) for the management screen.
// A district/division/state team admin sees the same list but their
// raisedAmount/donationCount/byDistrict are scoped to donors posted within
// their area (division_team -> their division's districts, state_team ->
// their whole state's districts) rather than the campaign's true global
// total — matching how Members/Sahyog/Kanyadan are already scoped.
router.get(
  "/admin/all",
  requireAuth,
  requireRole(...ADMIN_ROLES),
  requirePermission("campaigns"),
  attachDistrictScope,
  async (req, res) => {
    const campaigns = await prisma.campaign.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        payments: {
          select: {
            id: true,
            amount: true,
            transactionId: true,
            createdAt: true,
            guestName: true,
            guestPhone: true,
            user: {
              select: {
                name: true,
                membershipId: true,
                phone: true,
                headQuarter: true,
                companyName: true,
                designation: true,
                postingDistrictId: true,
                postingDistrict: { select: { name: true } }
              }
            }
          }
        }
      }
    });

    const withTotals = campaigns.map(({ payments, ...c }) => {
      const scoped = req.scope
        ? payments.filter((p) => p.user?.postingDistrictId && req.scope.districtIds.includes(p.user.postingDistrictId))
        : payments;

      const byDistrictMap = {};
      for (const p of scoped) {
        const name = p.user?.postingDistrict?.name || "Unknown";
        byDistrictMap[name] = byDistrictMap[name] || { district: name, raised: 0, count: 0 };
        byDistrictMap[name].raised += p.amount || 0;
        byDistrictMap[name].count += 1;
      }
      const byDistrict = Object.values(byDistrictMap).sort((a, b) => b.raised - a.raised);

      const donations = scoped
        .map((p) => ({
          id: p.id,
          donorName: p.user?.name || p.guestName || "Unknown",
          membershipId: p.user?.membershipId || "",
          phone: p.user?.phone || p.guestPhone || "",
          headQuarter: p.user?.headQuarter || "",
          companyName: p.user?.companyName || "",
          designation: p.user?.designation || "",
          district: p.user?.postingDistrict?.name || (p.guestName ? "Guest" : "Unknown"),
          amount: p.amount || 0,
          transactionId: p.transactionId || "",
          date: p.createdAt
        }))
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      return {
        ...c,
        raisedAmount: raisedAmount(scoped),
        donationCount: scoped.length,
        byDistrict,
        donations
      };
    });
    res.json({ campaigns: withMongoIds(withTotals) });
  }
);

router.post("/", ...adminOnly, async (req, res) => {
  try {
    const { title, description, fileDataUrl, imageUrl, targetAmount } = req.body || {};
    if (!String(title || "").trim() || !String(description || "").trim()) {
      return res.status(400).json({ error: "Title and description are required." });
    }

    let stored = { url: imageUrl || null, publicId: undefined };
    if (fileDataUrl) stored = await saveImage(fileDataUrl, "campaigns");

    const campaign = await prisma.campaign.create({
      data: {
        title: title.trim(),
        description: description.trim(),
        imageUrl: stored.url || null,
        publicId: stored.publicId || null,
        targetAmount: targetAmount ? Number(targetAmount) : null
      }
    });
    res.status(201).json({ campaign: withMongoIds({ ...campaign, raisedAmount: 0 }) });
  } catch (err) {
    console.error("Campaign create failed:", err);
    res.status(500).json({ error: err.message || "Could not create campaign" });
  }
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const data = {};
  if (req.body.title !== undefined) data.title = String(req.body.title).trim();
  if (req.body.description !== undefined) data.description = String(req.body.description).trim();
  if (req.body.status !== undefined && ["active", "closed"].includes(req.body.status)) data.status = req.body.status;
  if (req.body.targetAmount !== undefined) {
    data.targetAmount = req.body.targetAmount === "" || req.body.targetAmount === null ? null : Number(req.body.targetAmount);
  }

  try {
    if (req.body.fileDataUrl) {
      const existing = await prisma.campaign.findUnique({ where: { id: req.params.id } });
      const stored = await saveImage(req.body.fileDataUrl, "campaigns");
      data.imageUrl = stored.url;
      data.publicId = stored.publicId || null;
      if (existing?.publicId) {
        try {
          await deleteImage(existing.publicId);
        } catch (err) {
          console.error("Old campaign image delete failed:", err.message);
        }
      }
    }

    const campaign = await prisma.campaign.update({ where: { id: req.params.id }, data });
    res.json({ campaign: withMongoIds(campaign) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  const c = await prisma.campaign.findUnique({ where: { id: req.params.id } });
  if (!c) return res.status(404).json({ error: "Not found" });
  if (c.publicId) {
    try {
      await deleteImage(c.publicId);
    } catch (err) {
      console.error("Campaign image delete failed:", err.message);
    }
  }
  // Donations already made toward this campaign stay on record (Payment.
  // campaignId just goes null) — deleting the campaign must never delete a
  // member's payment history.
  await prisma.payment.updateMany({ where: { campaignId: req.params.id }, data: { campaignId: null } });
  await prisma.campaign.delete({ where: { id: req.params.id } });
  res.json({ message: "Campaign deleted" });
});

module.exports = router;
