const mongoose = require("mongoose");

const ContactMessageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String },
    phone: { type: String, required: true },
    district: { type: String },
    message: { type: String, required: true },
    status: { type: String, enum: ["new", "read", "resolved"], default: "new" }
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.ContactMessage || mongoose.model("ContactMessage", ContactMessageSchema);
