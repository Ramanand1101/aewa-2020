const express = require("express");
const HomeContent = require("../models/HomeContent");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();
const adminOnly = [requireAuth, requireRole("super_admin")];

const EDITABLE_FIELDS = [
  "aboutEyebrowHi",
  "aboutEyebrowEn",
  "aboutHeading1Hi",
  "aboutHeading1En",
  "aboutHeading2Hi",
  "aboutHeading2En",
  "aboutTextHi",
  "aboutTextEn",
  "causesEyebrowHi",
  "causesEyebrowEn",
  "causesHeadingHi",
  "causesHeadingEn",
  "causesViewAllHi",
  "causesViewAllEn",
  "causesViewAllHref",
  "causesTagHi",
  "causesTagEn",
  "causesReadMoreHi",
  "causesReadMoreEn",
  ...[1, 2, 3, 4].flatMap((n) => [
    `cause${n}TitleHi`,
    `cause${n}TitleEn`,
    `cause${n}DescHi`,
    `cause${n}DescEn`,
    `cause${n}Href`
  ])
];

// Public: editable homepage text (About section heading/paragraph).
router.get("/", async (_req, res) => {
  const content = await HomeContent.getSingleton();
  res.json({ content });
});

// Admin: update any of the editable fields.
router.put("/", ...adminOnly, async (req, res) => {
  const content = await HomeContent.getSingleton();
  const b = req.body || {};
  for (const key of EDITABLE_FIELDS) {
    if (b[key] !== undefined) content[key] = b[key];
  }
  await content.save();
  res.json({ content });
});

module.exports = router;
