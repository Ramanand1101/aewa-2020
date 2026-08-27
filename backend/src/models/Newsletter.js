const mongoose = require("mongoose");

const NewsletterSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true }
  },
  { timestamps: true }
);

module.exports = mongoose.models.Newsletter || mongoose.model("Newsletter", NewsletterSchema);
