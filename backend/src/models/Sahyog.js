const mongoose = require("mongoose");

const SahyogSchema = new mongoose.Schema(
  {
    alertNumber: { type: Number, required: true },
    memberName: { type: String, required: true },
    membershipId: { type: String },
    district: { type: String, required: true },
    category: { type: String, enum: ["A", "B", "C", "D"] },
    reason: {
      type: String,
      enum: ["death", "medical", "kanyadan", "education", "other"],
      default: "death"
    },
    amountCollected: { type: Number, required: true },
    beneficiaryName: { type: String },
    status: { type: String, enum: ["ongoing", "completed"], default: "ongoing" },
    remarks: { type: String },
    date: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.models.Sahyog || mongoose.model("Sahyog", SahyogSchema);
