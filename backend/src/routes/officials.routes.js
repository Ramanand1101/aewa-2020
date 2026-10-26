const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { saveImage, deleteImage } = require("../config/storage");
const { withMongoIds } = require("../lib/serialize");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];

const DISTRICT_SELECT = { select: { id: true, name: true } };
const ALL_INDIA = "All India";

// Officials tagged with a leadership category don't get their location
// typed in independently — it's derived from the category itself. "State
// President" is the one category that's genuinely tied to a single state
// (so it keeps a real, required state, just no division/district); every
// other category — the 3 seeded ones and any an admin adds later — is a
// national-level role with no location at all, state pinned to "All
// India". `categoryId` falsy (official has no category) leaves location
// untouched/caller-supplied, same as before this existed.
async function resolveLocationForCategory(categoryId) {
  if (!categoryId) return null;
  const category = await prisma.officialCategory.findUnique({ where: { id: categoryId } });
  if (!category) return null;
  if (category.name === "State President") return { division: null, districtId: null };
  return { state: ALL_INDIA, division: null, districtId: null };
}

// Public: anyone (no login) can browse office bearers, optionally narrowed
// by state / division — shown on the site's /officials page. Scoping is
// hierarchical, not a plain AND of independent filters: picking a state
// without a division shows only that state's own office bearers (division
// and district both unset), not every division/district-level official in
// the state — otherwise "just the state head" view is impossible to reach
// since a division official would always show alongside them. Picking a
// division shows everyone tagged with it, district-specific or not (there's
// no separate district filter on the public page).
router.get("/", async (req, res) => {
  const { state, division, district, directory } = req.query;
  const where = {};
  if (state) where.state = state;
  if (division) {
    where.division = division;
  } else if (state) {
    where.division = null;
    where.districtId = null;
  }
  if (district) where.districtId = district;

  // `directory=1` is sent only by the public /officials page's state/
  // division search. The leadership categories (Board of Patrons,
  // Organization Officials, Committee Members) are pinned to state:
  // "All India" and so never match a real state filter here — they have
  // their own carousel display instead. With no state picked yet there
  // is nothing state-scoped to show, so the grid starts empty rather
  // than leaking every state's data at once. Admin callers (the
  // Officials management table, the Arrange board) never send this
  // flag, so they keep seeing every official regardless of filter.
  if (directory && !state) {
    return res.json({ officials: [] });
  }

  const officials = await prisma.official.findMany({
    where,
    include: { district: DISTRICT_SELECT, category: { select: { name: true } } },
    // `order` is the admin's arrangement within a state/division (Arrange →
    // Division order); untouched officials all share 0 and fall back to A–Z.
    orderBy: [{ state: "asc" }, { division: "asc" }, { order: "asc" }, { name: "asc" }]
  });
  res.json({ officials: withMongoIds(officials) });
});

router.post("/", ...adminOnly, async (req, res) => {
  try {
    const { name, designation, phone, whatsapp, email, categoryId, fileDataUrl } = req.body || {};
    let { state, division, districtId } = req.body || {};
    if (!String(name || "").trim() || !String(designation || "").trim()) {
      return res.status(400).json({ error: "Name and designation are required." });
    }

    const override = await resolveLocationForCategory(categoryId);
    if (override) {
      if (override.state !== undefined) state = override.state;
      division = override.division;
      districtId = override.districtId;
    }

    if (!String(state || "").trim()) {
      return res.status(400).json({ error: "State is required." });
    }

    let stored = { url: null, publicId: undefined };
    if (fileDataUrl) stored = await saveImage(fileDataUrl, "officials");

    let order = 0;
    if (categoryId) {
      const max = await prisma.official.aggregate({ where: { categoryId }, _max: { order: true } });
      order = (max._max.order ?? -1) + 1;
    }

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
        categoryId: categoryId || null,
        order,
        photoUrl: stored.url,
        publicId: stored.publicId || null
      },
      include: { district: DISTRICT_SELECT, category: { select: { name: true } } }
    });
    res.status(201).json({ official: withMongoIds(official) });
  } catch (err) {
    console.error("Official create failed:", err);
    res.status(500).json({ error: err.message || "Could not add official" });
  }
});

// Bulk import from a CSV — same fields/rules as the single-record POST
// above, just looped. District is matched by name (within the given state,
// and division if supplied) since a CSV can only carry names, not ids.
// Best-effort: a bad row is skipped and reported rather than failing the
// whole batch. Photos can't travel in a CSV — those stay a per-official
// edit after import.
router.post("/bulk", ...adminOnly, async (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  if (!rows.length) return res.status(400).json({ error: "No rows to import." });

  const created = [];
  const errors = [];

  for (let i = 0; i < rows.length; i++) {
    const row = { ...rows[i] };
    try {
      if (!row.name || !String(row.name).trim()) throw new Error("Name is required.");
      if (!row.designation || !String(row.designation).trim()) throw new Error("Designation is required.");
      if (!row.state || !String(row.state).trim()) throw new Error("State is required.");

      const state = String(row.state).trim();
      const division = row.division ? String(row.division).trim() : null;

      let districtId = null;
      if (row.district && String(row.district).trim()) {
        const where = { state, name: String(row.district).trim() };
        if (division) where.division = division;
        const district = await prisma.district.findFirst({ where });
        if (!district) throw new Error(`District "${row.district}" not found in ${state}${division ? `/${division}` : ""}.`);
        districtId = district.id;
      }

      const official = await prisma.official.create({
        data: {
          name: String(row.name).trim(),
          designation: String(row.designation).trim(),
          phone: row.phone ? String(row.phone).trim() : null,
          whatsapp: row.whatsapp ? String(row.whatsapp).trim() : null,
          email: row.email ? String(row.email).trim() : null,
          state,
          division,
          districtId
        }
      });
      created.push(withMongoIds(official));
    } catch (err) {
      errors.push({ row: i + 1, name: row.name || "", error: err.message });
    }
  }

  res.status(created.length ? 201 : 400).json({ created: created.length, errors, officials: created });
});

// Bulk reorder / re-category in one shot — body: { categoryId: string|null,
// order: [officialId, ...] } in the new display order. Used both for
// dragging within a category (categoryId unchanged) and dragging an
// official into a different category (or into the "unassigned" pool,
// categoryId: null) from the admin Arrange screen.
router.patch("/reorder/category", ...adminOnly, async (req, res) => {
  const { categoryId } = req.body || {};
  const order = Array.isArray(req.body?.order) ? req.body.order : [];
  if (!order.length) return res.status(400).json({ error: "order[] is required." });

  // Everyone in this batch is landing in the same target category, so the
  // location override (if any) is the same for all of them — a drag/select
  // move doesn't carry a typed-in state, so State President keeps whatever
  // state each official already had, it just loses any division/district.
  const override = categoryId ? await resolveLocationForCategory(categoryId) : null;

  await prisma.$transaction(
    order.map((id, i) =>
      prisma.official.update({ where: { id }, data: { categoryId: categoryId || null, order: i, ...(override || {}) } })
    )
  );
  res.json({ message: "Reordered" });
});

// Display order of a division's (or state's) location-based officials —
// body: { order: [officialId, ...] } top to bottom, city blocks included.
// Only `order` changes; category, state, division and district stay as they
// are (unlike /reorder/category, which also moves officials between
// categories).
router.patch("/reorder/location", ...adminOnly, async (req, res) => {
  const order = Array.isArray(req.body?.order) ? req.body.order.map(String) : [];
  if (!order.length) return res.status(400).json({ error: "order[] is required." });
  if (new Set(order).size !== order.length) return res.status(400).json({ error: "order[] has duplicates." });
  const found = await prisma.official.count({ where: { id: { in: order } } });
  if (found !== order.length) return res.status(400).json({ error: "Some officials in order[] don't exist." });

  await prisma.$transaction(order.map((id, i) => prisma.official.update({ where: { id }, data: { order: i } })));
  res.json({ message: "Reordered" });
});

router.patch("/:id", ...adminOnly, async (req, res) => {
  const data = {};
  const { name, designation, phone, whatsapp, email, categoryId, fileDataUrl } = req.body || {};
  let { state, division, districtId } = req.body || {};
  if (name !== undefined) data.name = String(name).trim();
  if (designation !== undefined) data.designation = String(designation).trim();
  if (phone !== undefined) data.phone = phone || null;
  if (whatsapp !== undefined) data.whatsapp = whatsapp || null;
  if (email !== undefined) data.email = email || null;

  if (categoryId !== undefined) {
    data.categoryId = categoryId || null;
    const override = await resolveLocationForCategory(categoryId);
    if (override) {
      if (override.state !== undefined) state = override.state;
      division = override.division;
      districtId = override.districtId;
    }
  }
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
