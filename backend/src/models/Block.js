const mongoose = require("mongoose");

const BlockSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    district: { type: mongoose.Schema.Types.ObjectId, ref: "District", required: true }
  },
  { timestamps: true }
);

BlockSchema.index({ district: 1, name: 1 });

module.exports = mongoose.models.Block || mongoose.model("Block", BlockSchema);
