const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");
const { getHomeContent } = require("../lib/singletons");
const { withMongoIds } = require("../lib/serialize");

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

// Public: editable homepage text.
router.get("/", async (_req, res) => {
  const content = await getHomeContent();
  res.json({ content: withMongoIds(content) });
});

// Admin: update any of the editable fields.
router.put("/", ...adminOnly, async (req, res) => {
  await getHomeContent(); // ensure the row exists
  const b = req.body || {};
  const data = {};
  for (const key of EDITABLE_FIELDS) {
    if (b[key] !== undefined) data[key] = b[key];
  }
  const content = await prisma.homeContent.update({ where: { id: "singleton" }, data });
  res.json({ content: withMongoIds(content) });
});

module.exports = router;
