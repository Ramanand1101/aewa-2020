const mongoose = require("mongoose");

const USER_TYPES = ["A", "B", "C", "D"];
// A: Sarkari / Sanvidakarmi (govt & contract staff)
// B: Private karmi (private sector employees)
// C: Professional sanvarg (professionals: doctors, advocates, agents etc.)
// D: Anya sanvarg (other / general public)

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    fatherOrHusbandName: { type: String, required: true, trim: true },
    // No longer collected at registration — kept for older members who have
    // it. sparse so multiple new members without one don't collide on null.
    aadhaarNumber: { type: String, unique: true, sparse: true, trim: true, match: /^\d{12}$/ },
    pan: { type: String, required: true, unique: true, trim: true, uppercase: true, match: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/ },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true, match: /^\d{10}$/ },
    passwordHash: { type: String, required: true },
    membershipId: { type: String, unique: true }, // e.g. AEWA-A-000123
    userType: { type: String, enum: USER_TYPES, required: true },
    dob: { type: Date, required: true },
    gender: { type: String, enum: ["Male", "Female"], required: true },

    nomineeName: { type: String, required: true, trim: true },
    nomineeRelation: { type: String, required: true, trim: true },
    nomineeMobile: { type: String, required: true, trim: true, match: /^\d{10}$/ },

    // Legacy fields — no longer collected at registration (replaced by
    // designation/headQuarter/companyName below), kept for older members.
    profession: { type: String, trim: true },
    workplace: { type: String, trim: true },

    designation: { type: String, required: true, trim: true },
    headQuarter: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },

    state: { type: String, default: "Uttar Pradesh" },
    address: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    postingDistrict: { type: mongoose.Schema.Types.ObjectId, ref: "District", required: true },
    postingBlock: { type: mongoose.Schema.Types.ObjectId, ref: "Block" },

    referralSource: { type: String, required: true, trim: true },
    termsAccepted: { type: Boolean, required: true },

    // Required for public self-registration (enforced in auth.routes.js),
    // but left optional at the schema level so admins can still add offline
    // (e.g. cash-paid) members via POST /api/users without a screenshot.
    paymentScreenshotUrl: { type: String, trim: true },
    paymentTransactionId: { type: String, trim: true },
    paymentAmount: { type: Number },
    paymentOcrVerified: { type: Boolean, default: false },

    profilePhotoUrl: { type: String },
    idProofUrl: { type: String },
    // district_team manages one district (their own postingDistrict);
    // state_team manages every district within one state (their `state`
    // field); super_admin is unrestricted.
    role: { type: String, enum: ["member", "district_team", "state_team", "super_admin"], default: "member" },
    // Feature areas a district_team / state_team admin may manage. super_admin
    // ignores this and can do everything. Assigned by super_admin.
    permissions: { type: [String], default: [] },
    status: { type: String, enum: ["pending", "active", "suspended"], default: "pending" },
    lastContributionAt: { type: Date },
    validUntil: { type: Date },
    joinedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

UserSchema.index({ userType: 1, postingDistrict: 1 });
UserSchema.index({ paymentTransactionId: 1 }); // fast duplicate lookup on registration

module.exports = mongoose.models.User || mongoose.model("User", UserSchema);
module.exports.USER_TYPE_LIST = USER_TYPES;
