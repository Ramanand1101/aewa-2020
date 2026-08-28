const mongoose = require("mongoose");

const DistrictSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    state: { type: String, default: "Uttar Pradesh" }
  },
  { timestamps: true }
);

DistrictSchema.index({ name: 1, state: 1 }, { unique: true });

module.exports = mongoose.models.District || mongoose.model("District", DistrictSchema);
