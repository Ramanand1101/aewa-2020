const mongoose = require("mongoose");

const DistrictSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    state: { type: String, default: "Uttar Pradesh" }
  },
  { timestamps: true }
);

module.exports = mongoose.models.District || mongoose.model("District", DistrictSchema);
