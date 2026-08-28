const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
const USER_TYPE_LIST = ["A", "B", "C", "D"];

const LOCATION_POPULATE = [
  { path: "postingDistrict", select: "name" },
  { path: "postingBlock", select: "name" }
];

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "30d" });
}

function userResponse(user) {
  return {
    id: user._id,
    name: user.name,
    userType: user.userType,
    postingDistrict: user.postingDistrict,
    postingBlock: user.postingBlock,
    membershipId: user.membershipId,
    role: user.role,
    status: user.status
  };
}

router.post("/register", async (req, res) => {
  try {
    const {
      name,
      fatherOrHusbandName,
      aadhaarNumber,
      pan,
      email,
      phone,
      password,
      confirmPassword,
      userType,
      dob,
      gender,
      nomineeName,
      nomineeRelation,
      nomineeMobile,
      designation,
      headQuarter,
      companyName,
      state,
      address,
      pincode,
      postingDistrict,
      postingBlock,
      referralSource,
      termsAccepted,
      paymentScreenshotUrl,
      paymentTransactionId,
      paymentAmount,
      paymentOcrVerified
    } = req.body;

    const requiredFields = {
      name,
      fatherOrHusbandName,
      aadhaarNumber,
      pan,
      email,
      phone,
      password,
      confirmPassword,
      userType,
      dob,
      gender,
      nomineeName,
      nomineeRelation,
      nomineeMobile,
      designation,
      headQuarter,
      companyName,
      state,
      address,
      pincode,
      postingDistrict,
      referralSource,
      paymentScreenshotUrl,
      paymentTransactionId
    };
    const missing = Object.entries(requiredFields).some(([, v]) => v === undefined || v === null || v === "");
    if (missing) {
      return res.status(400).json({ error: "सभी आवश्यक फ़ील्ड भरें (All required fields must be filled)." });
    }
    if (!termsAccepted) {
      return res.status(400).json({ error: "कृपया नियम व शर्तें स्वीकार करें (You must accept the Terms & Conditions)." });
    }
    if (!USER_TYPE_LIST.includes(userType)) {
      return res.status(400).json({ error: "अमान्य यूज़र टाइप (Invalid user type)." });
    }
    if (!/^\d{12}$/.test(aadhaarNumber)) {
      return res.status(400).json({ error: "आधार नंबर 12 अंकों का होना चाहिए." });
    }
    if (!/^[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}$/.test(pan)) {
      return res.status(400).json({ error: "अमान्य पैन नंबर (Invalid PAN number)." });
    }
    if (!/^\d{10}$/.test(phone)) {
      return res.status(400).json({ error: "मोबाइल नंबर 10 अंकों का होना चाहिए." });
    }
    if (!/^\d{10}$/.test(nomineeMobile)) {
      return res.status(400).json({ error: "नॉमिनी का मोबाइल नंबर 10 अंकों का होना चाहिए." });
    }
    if (!/^\d{6}$/.test(pincode)) {
      return res.status(400).json({ error: "पिनकोड 6 अंकों का होना चाहिए." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "पासवर्ड कम से कम 6 अक्षर का होना चाहिए." });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: "पासवर्ड और कन्फर्म पासवर्ड मेल नहीं खाते." });
    }

    const existing = await User.findOne({ $or: [{ email }, { phone }, { aadhaarNumber }, { pan: pan.toUpperCase() }] });
    if (existing) {
      return res.status(409).json({ error: "इस ईमेल/मोबाइल/आधार/पैन नंबर से पहले से एक खाता मौजूद है." });
    }

    // A payment transaction ID can only be used for one registration.
    const txn = String(paymentTransactionId || "").trim();
    if (txn) {
      const escaped = txn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const txnUsed = await User.findOne({ paymentTransactionId: { $regex: `^${escaped}$`, $options: "i" } });
      if (txnUsed) {
        return res
          .status(409)
          .json({ error: "यह ट्रांजेक्शन आईडी पहले से इस्तेमाल हो चुकी है (This transaction ID has already been used)." });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const countInType = await User.countDocuments({ userType });
    const membershipId = `AEWA-${userType}-${String(countInType + 1).padStart(6, "0")}`;

    const user = await User.create({
      name,
      fatherOrHusbandName,
      aadhaarNumber,
      pan: pan.toUpperCase(),
      email,
      phone,
      passwordHash,
      userType,
      dob,
      gender,
      nomineeName,
      nomineeRelation,
      nomineeMobile,
      designation,
      headQuarter,
      companyName,
      state,
      address,
      pincode,
      postingDistrict,
      postingBlock: postingBlock || undefined,
      referralSource,
      termsAccepted: true,
      paymentScreenshotUrl,
      paymentTransactionId,
      paymentAmount: paymentAmount ? Number(paymentAmount) : undefined,
      paymentOcrVerified: Boolean(paymentOcrVerified),
      membershipId,
      status: "pending"
    });
    await user.populate(LOCATION_POPULATE);

    const token = signToken({ id: user._id.toString(), role: user.role });

    res.json({
      message: "रजिस्ट्रेशन सफल!",
      token,
      user: userResponse(user)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { identifier, password } = req.body; // email or phone

    if (!identifier || !password) {
      return res.status(400).json({ error: "ईमेल/मोबाइल और पासवर्ड दर्ज करें." });
    }

    const user = await User.findOne({ $or: [{ email: identifier }, { phone: identifier }] }).populate(LOCATION_POPULATE);
    if (!user) return res.status(404).json({ error: "खाता नहीं मिला." });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: "पासवर्ड गलत है." });

    const token = signToken({ id: user._id.toString(), role: user.role });

    res.json({
      message: "लॉगिन सफल",
      token,
      user: userResponse(user)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id).select("-passwordHash").populate(LOCATION_POPULATE);
  res.json({ user });
});

// Public: has this payment transaction ID already been used for a registration?
router.get("/txn-available", async (req, res) => {
  const txn = String(req.query.txnId || "").trim();
  if (!txn) return res.json({ available: true });
  const escaped = txn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const used = await User.exists({ paymentTransactionId: { $regex: `^${escaped}$`, $options: "i" } });
  res.json({ available: !used });
});

module.exports = router;
