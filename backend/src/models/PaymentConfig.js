const mongoose = require("mongoose");

/**
 * Singleton document (only one is ever created) holding the joining fees per
 * user category, the renewal (vyawastha) fee, bank details and the payment QR
 * that an admin uploads. Public pages read it; admins edit it.
 */
const PaymentConfigSchema = new mongoose.Schema(
  {
    joiningFees: {
      A: { type: Number, default: 0 },
      B: { type: Number, default: 0 },
      C: { type: Number, default: 0 },
      D: { type: Number, default: 0 }
    },
    vyawasthaFee: { type: Number, default: 51 },

    qrImageUrl: { type: String },
    qrPublicId: { type: String },

    upiId: { type: String, trim: true }, // e.g. name@okhdfcbank — powers the dynamic amount QR
    upiPayeeName: { type: String, trim: true }, // shown in the UPI app
    accountHolder: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifsc: { type: String, trim: true },
    branch: { type: String, trim: true },
    bank: { type: String, trim: true },

    note: { type: String, trim: true }
  },
  { timestamps: true }
);

// Always return (creating if needed) the single config document.
PaymentConfigSchema.statics.getSingleton = async function () {
  let doc = await this.findOne();
  if (!doc) doc = await this.create({});
  return doc;
};

module.exports = mongoose.models.PaymentConfig || mongoose.model("PaymentConfig", PaymentConfigSchema);
