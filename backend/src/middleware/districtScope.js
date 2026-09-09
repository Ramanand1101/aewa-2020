const prisma = require("../prisma");

/**
 * Must run after requireAuth/attachUser (req.user set). Attaches req.scope
 * describing which districts this admin may see/act on:
 *   - super_admin: req.scope = null (no restriction)
 *   - state_team: req.scope = { state, districtIds, districtNames } for every
 *     district in their own `state`
 *   - district_team: req.scope = { districtIds, districtNames } containing
 *     just their own posting district
 *   - anyone else (member, anonymous, or not yet resolved): req.scope = null
 */
async function attachDistrictScope(req, res, next) {
  if (!req.user || !["district_team", "division_team", "state_team"].includes(req.user.role)) {
    req.scope = null;
    return next();
  }
  try {
    const admin = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { postingDistrictId: true, state: true, division: true }
    });

    if (req.user.role === "division_team") {
      if (!admin?.division) {
        return res.status(403).json({ error: "आपका मंडल सेट नहीं है, कृपया सुपर एडमिन से संपर्क करें।" });
      }
      const districts = await prisma.district.findMany({
        where: { division: admin.division },
        select: { id: true, name: true }
      });
      req.scope = {
        division: admin.division,
        districtIds: districts.map((d) => d.id),
        districtNames: districts.map((d) => d.name)
      };
      return next();
    }

    if (req.user.role === "district_team") {
      if (!admin?.postingDistrictId) {
        return res.status(403).json({ error: "आपका जिला सेट नहीं है, कृपया सुपर एडमिन से संपर्क करें।" });
      }
      const district = await prisma.district.findUnique({
        where: { id: admin.postingDistrictId },
        select: { name: true }
      });
      req.scope = {
        districtIds: [admin.postingDistrictId],
        districtNames: district?.name ? [district.name] : []
      };
      return next();
    }

    // state_team
    if (!admin?.state) {
      return res.status(403).json({ error: "आपका राज्य सेट नहीं है, कृपया सुपर एडमिन से संपर्क करें।" });
    }
    const districts = await prisma.district.findMany({
      where: { state: admin.state },
      select: { id: true, name: true }
    });
    req.scope = {
      state: admin.state,
      districtIds: districts.map((d) => d.id),
      districtNames: districts.map((d) => d.name)
    };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { attachDistrictScope };
