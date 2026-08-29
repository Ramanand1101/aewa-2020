const mongoose = require("mongoose");

const SECTIONS = ["hero", "about", "cause1", "cause2", "cause3", "cause4"];

const SiteSlideSchema = new mongoose.Schema(
  {
    section: { type: String, enum: SECTIONS, required: true },
    imageUrl: { type: String, required: true },
    publicId: { type: String },
    alt: { type: String, trim: true },
    order: { type: Number, default: 0 },
    visible: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.models.SiteSlide || mongoose.model("SiteSlide", SiteSlideSchema);
module.exports.SECTIONS = SECTIONS;
