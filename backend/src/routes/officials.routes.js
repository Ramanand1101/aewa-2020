const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { saveImage, deleteImage } = require("../config/storage");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];

const DISTRICT_SELECT = { select: { id: true, name: true } };

// Any logged-in member: browse office bearers, optionally narrowed by
// state / division / district — same query-param shape as /api/locations.
router.get("/", requireAuth, async (req, res) => {
  const { state, division, district } = req.query;
  const where = {};
  if (state) where.state = state;
  if (division) where.division = division;
  if (district) where.districtId = district;

  const officials = await prisma.official.findMany({
    where,
    include: { district: DISTRICT_SELECT },
    orderBy: [{ state: "asc" }, { division: "asc" }, { name: "asc" }]
  });
  res.json({ officials: withMongoIds(officials) });
});

router.post("/", ...adminOnly, async (req, res) => {
  try {
    const { name, designation, phone, whatsapp, email, state, division, districtId, fileDataUrl } = req.body || {};
    if (!String(name || "").trim() || !String(designation || "").trim() || !String(state || "").trim()) {
      return res.status(400).json({ error: "Name, designation and state are required." });
    }

    let stored = { url: null, publicId: undefined };
    if (fileDataUrl) stored = await saveImage(fileDataUrl, "officials");

    const official = await prisma.official.create({
      data: {
        name: name.trim(),
        designation: designation.trim(),
        phone: phone || null,
        whatsapp: whatsapp || null,
        email: email || null,
        state: state.trim(),
        division: division || null,
        districtId: districtId || null,
        photoUrl: stored.url,
        publicId: stored.publicId || null
      },
      include: { district: DISTRICT_SELECT }
    });
    res.status(201).json({ official: withMongoIds(official) });
  } catch (err) {
    console.error("Official create failed:", err);
    res.status(500).json({ error: err.message || "Could not add official" });
  }
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const data = {};
  const { name, designation, phone, whatsapp, email, state, division, districtId, fileDataUrl } = req.body || {};
  if (name !== undefined) data.name = String(name).trim();
  if (designation !== undefined) data.designation = String(designation).trim();
  if (phone !== undefined) data.phone = phone || null;
  if (whatsapp !== undefined) data.whatsapp = whatsapp || null;
  if (email !== undefined) data.email = email || null;
  if (state !== undefined) data.state = String(state).trim();
  if (division !== undefined) data.division = division || null;
  if (districtId !== undefined) data.districtId = districtId || null;

  try {
    if (fileDataUrl) {
      const existing = await prisma.official.findUnique({ where: { id: req.params.id } });
      const stored = await saveImage(fileDataUrl, "officials");
      data.photoUrl = stored.url;
      data.publicId = stored.publicId || null;
      if (existing?.publicId) {
        try {
          await deleteImage(existing.publicId);
        } catch (err) {
          console.error("Old official photo delete failed:", err.message);
        }
      }
    }

    const official = await prisma.official.update({
      where: { id: req.params.id },
      data,
      include: { district: DISTRICT_SELECT }
    });
    res.json({ official: withMongoIds(official) });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Not found" });
    throw err;
  }
});

router.delete("/:id", ...adminOnly, async (req, res) => {
  const o = await prisma.official.findUnique({ where: { id: req.params.id } });
  if (!o) return res.status(404).json({ error: "Not found" });
  if (o.publicId) {
    try {
      await deleteImage(o.publicId);
    } catch (err) {
      console.error("Official photo delete failed:", err.message);
    }
  }
  await prisma.official.delete({ where: { id: req.params.id } });
  res.json({ message: "Official deleted" });
});

module.exports = router;
