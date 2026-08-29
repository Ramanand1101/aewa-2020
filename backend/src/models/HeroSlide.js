const mongoose = require("mongoose");

const HeroSlideSchema = new mongoose.Schema(
  {
    imageUrl: { type: String, required: true },
    publicId: { type: String },
    alt: { type: String, trim: true },
    order: { type: Number, default: 0 },
    visible: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.models.HeroSlide || mongoose.model("HeroSlide", HeroSlideSchema);
