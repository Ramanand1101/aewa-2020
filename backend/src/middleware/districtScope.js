const User = require("../models/User");
const District = require("../models/District");

/**
 * Must run after requireAuth/attachUser (req.user set). For a
 * district_admin, resolves their own posting district and attaches it as
 * req.districtScope = { id, name } — id for querying User.postingDistrict
 * (ObjectId ref), name for querying Sahyog/Kanyadan.district (plain string
 * field on those models). Every other role (state_admin, member, anonymous)
 * gets req.districtScope = null, meaning "no restriction".
 */
async function attachDistrictScope(req, res, next) {
  if (!req.user || req.user.role !== "district_admin") {
    req.districtScope = null;
    return next();
  }
  try {
    const admin = await User.findById(req.user.id).select("postingDistrict");
    if (!admin?.postingDistrict) {
      return res.status(403).json({ error: "आपका जिला सेट नहीं है, कृपया सुपर एडमिन से संपर्क करें।" });
    }
    const district = await District.findById(admin.postingDistrict).select("name");
    req.districtScope = { id: String(admin.postingDistrict), name: district?.name || null };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { attachDistrictScope };
