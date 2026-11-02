const express = require("express");
const bcrypt = require("bcryptjs");
const prisma = require("../prisma");
const { requireAuth, signToken } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");
const { registrationExpiryDate } = require("../lib/membership");
const { nextMembershipId, isMembershipIdConflict } = require("../lib/membershipId");
const { joiningFeeFor, MAX_PAYMENT_AMOUNT } = require("../lib/membership");
const { isOwnPaymentScreenshotUrl } = require("../config/storage");
const { findTxnUsage, formatTxnUsageMessage, normalizeTokens, isPayeeUpiId, NOT_A_TXN_MESSAGE } = require("../lib/txnDuplicate");
const { sendReceiptEmail, sendNewRegistrationAdminEmail, sendPasswordResetEmail, REGISTRATION_PENDING_NOTE } = require("../lib/mailer");
const { reviewLinks } = require("../lib/registrationReview");
const { resetUrl, verifyResetToken } = require("../lib/passwordReset");
const { passwordFingerprint } = require("../middleware/auth");

const router = express.Router();
const USER_TYPE_LIST = ["A", "B", "C", "D"];
// Prisma enum identifiers -> the pretty label the frontend sends/shows.
const BLOOD_GROUP_LIST = ["A_POS", "A_NEG", "B_POS", "B_NEG", "AB_POS", "AB_NEG", "O_POS", "O_NEG"];

const LOCATION_INCLUDE = {
  postingDistrict: { select: { id: true, name: true, division: true } },
  postingBlock: { select: { id: true, name: true } },
  // The registration Payment row's serial number — for the "Download Receipt"
  // button on the member's own View Profile, which prints it in the
  // receipt's Sr. No. slot.
  payments: {
    where: { purpose: "registration" },
    select: { srNo: true },
    orderBy: { createdAt: "asc" },
    take: 1
  }
};


function userResponse(user) {
  return withMongoIds({
    id: user.id,
    name: user.name,
    userType: user.userType,
    postingDistrict: user.postingDistrict,
    postingBlock: user.postingBlock,
    membershipId: user.membershipId,
    role: user.role,
    status: user.status,
    state: user.state,
    division: user.division,
    permissions: user.permissions
  });
}

router.post("/register", async (req, res) => {
  try {
    const {
      name, fatherOrHusbandName, pan, email, phone, password, confirmPassword,
      userType, dob, gender, bloodGroup, nomineeName, nomineeRelation, nomineeMobile,
      designation, headQuarter, subHeadquarter, companyName, state, address, pincode,
      postingDistrict, postingBlock, referralSource, termsAccepted,
      paymentScreenshotUrl, paymentTransactionId, paymentTransactionIdCandidates, paymentAmount, paymentOcrVerified
    } = req.body;

    const requiredFields = {
      name, fatherOrHusbandName, pan, email, phone, password, confirmPassword,
      userType, dob, gender, bloodGroup, nomineeName, nomineeRelation, nomineeMobile,
      designation, headQuarter, companyName, state, address, pincode,
      referralSource, paymentScreenshotUrl, paymentTransactionId
    };
    const missing = Object.entries(requiredFields).some(([, v]) => v === undefined || v === null || v === "");
    if (missing) {
      return res.status(400).json({ error: "सभी आवश्यक फ़ील्ड भरें (All required fields must be filled)." });
    }
    if (userType === "D" && !String(subHeadquarter || "").trim()) {
      return res.status(400).json({ error: "कृपया उप-मुख्यालय/तहसील दर्ज करें (Please enter Sub-Headquarter/Tehsil)." });
    }
    if (!termsAccepted) {
      return res.status(400).json({ error: "कृपया नियम व शर्तें स्वीकार करें (You must accept the Terms & Conditions)." });
    }
    if (!USER_TYPE_LIST.includes(userType)) {
      return res.status(400).json({ error: "अमान्य यूज़र टाइप (Invalid user type)." });
    }
    if (!BLOOD_GROUP_LIST.includes(bloodGroup)) {
      return res.status(400).json({ error: "कृपया रक्त समूह चुनें (Please select your blood group)." });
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

    // Payment proof is checked here, not just in the browser: the screenshot
    // must be one this API stored, and the amount at least the category's
    // configured joining fee. The OCR flag is the payer's own device's
    // opinion — kept as a hint for admins, never trusted as verification.
    if (!isOwnPaymentScreenshotUrl(paymentScreenshotUrl)) {
      return res.status(400).json({ error: "कृपया भुगतान का स्क्रीनशॉट फिर से अपलोड करें। (Please upload the payment screenshot again.)" });
    }
    const paid = Number(paymentAmount);
    const joiningFee = await joiningFeeFor(userType);
    if (!Number.isFinite(paid) || paid <= 0 || paid > MAX_PAYMENT_AMOUNT || paid < joiningFee) {
      return res.status(400).json({
        error: `भुगतान राशि निर्धारित शुल्क ₹${joiningFee} से कम या अमान्य है। (Amount paid is missing, invalid or below the joining fee of ₹${joiningFee}.)`
      });
    }
    const ocrHint = paymentOcrVerified === true;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }, { pan: pan.toUpperCase() }] }
    });
    if (existing) {
      return res.status(409).json({ error: "इस ईमेल/मोबाइल/पैन नंबर से पहले से एक खाता मौजूद है." });
    }

    const txn = String(paymentTransactionId || "").trim();
    // A transaction ID — or any other number OCR spotted on the same
    // screenshot — already spent on someone's registration (User) or on a
    // donation/vyawastha/campaign payment (Payment) can't be reused here.
    if (txn) {
      if (await isPayeeUpiId(txn)) return res.status(400).json({ error: NOT_A_TXN_MESSAGE });
      const existingUsage = await findTxnUsage(txn, paymentTransactionIdCandidates);
      if (existingUsage) {
        return res.status(409).json({ error: formatTxnUsageMessage(existingUsage) });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Retried only when another registration took the same membership ID in
    // the meantime; any other unique clash (email/phone/PAN) is a real 409.
    let user;
    let membershipId;
    for (let attempt = 1; ; attempt++) {
      membershipId = await nextMembershipId(prisma, userType);
      try {
        user = await prisma.user.create({
          data: {
            name,
            fatherOrHusbandName,
            pan: pan.toUpperCase(),
            email,
            phone,
            passwordHash,
            userType,
            dob: new Date(dob),
            gender,
            bloodGroup,
            nomineeName,
            nomineeRelation,
            nomineeMobile,
            designation,
            headQuarter,
            subHeadquarter: subHeadquarter ? String(subHeadquarter).trim() : null,
            companyName,
            state,
            address,
            pincode,
            postingDistrictId: postingDistrict || null,
            postingBlockId: postingBlock || null,
            referralSource,
            termsAccepted: true,
            paymentScreenshotUrl,
            paymentTransactionId,
            paymentTransactionIdCandidates: normalizeTokens(txn, paymentTransactionIdCandidates),
            paymentAmount: paid,
            paymentOcrVerified: ocrHint,
            membershipId,
            status: "pending",
            validUntil: registrationExpiryDate()
          },
          include: LOCATION_INCLUDE
        });
        break;
      } catch (err) {
        if (isMembershipIdConflict(err) && attempt < 5) continue;
        if (err?.code === "P2002") {
          return res.status(409).json({ error: "इस ईमेल/मोबाइल/पैन नंबर से पहले से एक खाता मौजूद है." });
        }
        throw err;
      }
    }

    // Registration's own payment record — User.payment* above stays the fast,
    // single-row read every existing view already relies on; this Payment row
    // is just so registration shows up consistently alongside donation/
    // vyawastha payments in a member's full history (GET /api/payments/user/:id).
    let registrationPayment = null;
    try {
      registrationPayment = await prisma.payment.create({
        data: {
          userId: user.id,
          purpose: "registration",
          screenshotUrl: paymentScreenshotUrl,
          transactionId: txn || null,
          amount: paid,
          ocrVerified: ocrHint
        }
      });
    } catch (paymentErr) {
      // Never block a successful registration over this secondary record.
      console.error("[Register] Payment row creation failed:", paymentErr.message);
    }

    if (user.email) {
      sendReceiptEmail({
        to: user.email,
        name: user.name,
        amount: paid,
        label: `Registration — Category ${userType}`,
        transactionId: txn,
        srNo: registrationPayment?.srNo,
        validUntil: user.validUntil,
        noteHtml: REGISTRATION_PENDING_NOTE
      }).catch((err) => console.error("[Register] receipt email failed:", err));
    }
    // One email to the admin inbox with everything needed to decide: the
    // details, the payment screenshot, and Approve / Reject / admin-panel
    // links (see lib/registrationReview.js).
    sendNewRegistrationAdminEmail({
      rows: [
        ["Name", user.name],
        ["Membership ID", membershipId],
        ["Category", userType],
        ["Phone", phone],
        ["Email", email],
        ["State", state],
        ["Head Quarter / District", headQuarter],
        ["Designation", designation],
        ["Company", companyName],
        ["Amount paid", `₹${paid.toLocaleString("en-IN")}`],
        ["Transaction ID", txn || "—"],
        ["OCR check (payer's device)", ocrHint ? "Matched" : "Not matched — check the screenshot"]
      ],
      screenshotUrl: paymentScreenshotUrl,
      ...reviewLinks(user)
    }).catch((err) => console.error("[Register] new-registration email failed:", err));

    const token = signToken(user);

    res.json({ message: "रजिस्ट्रेशन सफल!", token, user: userResponse(user) });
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

    const user = await prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { phone: identifier }] },
      include: LOCATION_INCLUDE
    });
    if (!user) return res.status(404).json({ error: "खाता नहीं मिला." });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: "पासवर्ड गलत है." });

    const token = signToken(user);

    res.json({ message: "लॉगिन सफल", token, user: userResponse(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  let user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: LOCATION_INCLUDE
  });
  // Self-heal this one member's status here (cheap, single row) rather than
  // the bulk sweep — that runs on the admin listing routes instead, where a
  // full-table check is actually needed.
  if (user && user.status === "active" && user.validUntil && user.validUntil < new Date()) {
    user = await prisma.user.update({ where: { id: user.id }, data: { status: "pending" }, include: LOCATION_INCLUDE });
  }
  if (user) delete user.passwordHash;
  res.json({ user: withMongoIds(user) });
});

// Signed-in user changes their own password.
router.post("/change-password", requireAuth, async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "वर्तमान और नया पासवर्ड दोनों दर्ज करें." });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ error: "नया पासवर्ड कम से कम 6 अक्षर का होना चाहिए." });
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    return res.status(400).json({ error: "नया पासवर्ड और कन्फर्म पासवर्ड मेल नहीं खाते." });
  }
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { passwordHash: true } });
  if (!user) return res.status(404).json({ error: "खाता नहीं मिला." });
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "वर्तमान पासवर्ड गलत है." });
  // The new hash invalidates every token issued before now (see
  // passwordFingerprint) — this session continues on the fresh token.
  const updated = await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) },
    select: { id: true, role: true, passwordHash: true }
  });
  res.json({ message: "पासवर्ड बदल दिया गया।", token: signToken(updated) });
});

// Public: "forgot password" — emails a one-time reset link to the account's
// registered email. Always the same answer whether or not the account
// exists, so this can't be used to find out who is a member.
const FORGOT_SENT = "अगर यह खाता मौजूद है, तो पासवर्ड रीसेट लिंक उसके रजिस्टर्ड ईमेल पर भेज दिया गया है। (If this account exists, a reset link has been sent to its registered email.)";

router.post("/forgot-password", async (req, res) => {
  const identifier = String(req.body?.identifier || "").trim();
  if (!identifier) return res.status(400).json({ error: "ईमेल या मोबाइल नंबर दर्ज करें." });
  try {
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { phone: identifier }] },
      select: { id: true, name: true, email: true, passwordHash: true }
    });
    if (user?.email) {
      // Not awaited: replying at once keeps the response time the same
      // whether or not an account matched.
      sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl: resetUrl(user) })
        .catch((err) => console.error("[ForgotPassword] email failed:", err));
    }
    res.json({ message: FORGOT_SENT });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

// Public: set a new password with the link from the email.
router.post("/reset-password", async (req, res) => {
  const { token, newPassword, confirmPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: "नया पासवर्ड कम से कम 6 अक्षर का होना चाहिए." });
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    return res.status(400).json({ error: "नया पासवर्ड और कन्फर्म पासवर्ड मेल नहीं खाते." });
  }
  const expired = "यह लिंक अमान्य है या इसकी समय-सीमा समाप्त हो गई है — कृपया फिर से 'पासवर्ड भूल गए' करें। (This link is invalid or has expired.)";
  const payload = verifyResetToken(token);
  if (!payload) return res.status(400).json({ error: expired });
  try {
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, passwordHash: true } });
    // Already used (the password has changed since the link was sent).
    if (!user || payload.pv !== passwordFingerprint(user.passwordHash)) {
      return res.status(400).json({ error: expired });
    }
    // The new hash also signs out every existing session (see
    // passwordFingerprint).
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 10) } });
    res.json({ message: "पासवर्ड बदल दिया गया — अब नए पासवर्ड से लॉगिन करें। (Password changed — please log in.)" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "सर्वर त्रुटि, कृपया पुनः प्रयास करें." });
  }
});

// Public: has this payment transaction ID already been used for a registration?
router.get("/txn-available", async (req, res) => {
  const txn = String(req.query.txnId || "").trim();
  if (!txn) return res.json({ available: true });
  if (await isPayeeUpiId(txn)) return res.json({ available: false, reason: NOT_A_TXN_MESSAGE });
  const usage = await findTxnUsage(txn);
  res.json({ available: !usage, reason: usage ? formatTxnUsageMessage(usage) : undefined });
});

module.exports = router;
