const mongoose = require("mongoose");

const KanyadanSchema = new mongoose.Schema(
  {
    applicantName: { type: String, required: true },
    membershipId: { type: String, required: true },
    daughterName: { type: String, required: true },
    district: { type: String, required: true },
    marriageDate: { type: Date },
    amountSanctioned: { type: Number },
    status: {
      type: String,
      enum: ["applied", "under_review", "approved", "disbursed", "rejected"],
      default: "applied"
    },
    remarks: { type: String }
  },
  { timestamps: true }
);

module.exports = mongoose.models.Kanyadan || mongoose.model("Kanyadan", KanyadanSchema);
