const User = require("../models/User");
const District = require("../models/District");

/**
 * Must run after requireAuth/attachUser (req.user set). Attaches req.scope
 * describing which districts this admin may see/act on:
 *   - super_admin: req.scope = null (no restriction)
 *   - state_team: req.scope = { districtIds, districtNames } for every
 *     district in their own `state`
 *   - district_team: req.scope = { districtIds, districtNames } containing
 *     just their own posting district
 *   - anyone else (member, anonymous, or not yet resolved): req.scope = null
 */
async function attachDistrictScope(req, res, next) {
  if (!req.user || !["district_team", "state_team"].includes(req.user.role)) {
    req.scope = null;
    return next();
  }
  try {
    const admin = await User.findById(req.user.id).select("postingDistrict state");

    if (req.user.role === "district_team") {
      if (!admin?.postingDistrict) {
        return res.status(403).json({ error: "आपका जिला सेट नहीं है, कृपया सुपर एडमिन से संपर्क करें।" });
      }
      const district = await District.findById(admin.postingDistrict).select("name");
      req.scope = {
        districtIds: [String(admin.postingDistrict)],
        districtNames: district?.name ? [district.name] : []
      };
      return next();
    }

    // state_team
    if (!admin?.state) {
      return res.status(403).json({ error: "आपका राज्य सेट नहीं है, कृपया सुपर एडमिन से संपर्क करें।" });
    }
    const districts = await District.find({ state: admin.state }).select("name");
    req.scope = {
      state: admin.state,
      districtIds: districts.map((d) => String(d._id)),
      districtNames: districts.map((d) => d.name)
    };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { attachDistrictScope };
