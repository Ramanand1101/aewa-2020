const express = require("express");
const bcrypt = require("bcryptjs");
const prisma = require("../prisma");
const { requireAuth, signToken } = require("../middleware/auth");
const { withMongoIds } = require("../lib/serialize");
const { joiningFeeFor, MAX_PAYMENT_AMOUNT } = require("../lib/membership");
const { isOwnPaymentScreenshotUrl } = require("../config/storage");
const { findTxnUsage, formatTxnUsageMessage, isPayeeUpiId, NOT_A_TXN_MESSAGE } = require("../lib/txnDuplicate");
const { sendPasswordResetEmail } = require("../lib/mailer");
const { requireLegacyQrPayments } = require("../lib/paymentRules");
const {
  registrationFormError, pickRegistrationForm, accountExists, createRegisteredMember, userResponse, ACCOUNT_EXISTS, LOCATION_INCLUDE
} = require("../lib/memberRegistration");
const { resetUrl, verifyResetToken } = require("../lib/passwordReset");
const { passwordFingerprint } = require("../middleware/auth");

const router = express.Router();

// New members register through Cashfree (POST /api/pg/orders/registration).
router.post("/register", requireLegacyQrPayments, async (req, res) => {
  try {
    const body = req.body || {};
    const { password, userType, paymentScreenshotUrl, paymentTransactionId, paymentTransactionIdCandidates, paymentAmount, paymentOcrVerified } = body;

    const formError = registrationFormError(body);
    if (formError) return res.status(400).json({ error: formError });
    if (!paymentScreenshotUrl || !paymentTransactionId) {
      return res.status(400).json({ error: "सभी आवश्यक फ़ील्ड भरें (All required fields must be filled)." });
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

    if (await accountExists(body)) return res.status(409).json({ error: ACCOUNT_EXISTS });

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
    let user;
    try {
      ({ user } = await createRegisteredMember(pickRegistrationForm(body), passwordHash, {
        amount: paid,
        transactionId: txn,
        transactionIdCandidates: paymentTransactionIdCandidates,
        screenshotUrl: paymentScreenshotUrl,
        ocrVerified: paymentOcrVerified === true
      }));
    } catch (err) {
      if (err.status === 409) return res.status(409).json({ error: err.message });
      throw err;
    }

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
    if (!valid) {
      // Super-admin override: an admin may sign in to a member's account by
      // entering that member's email/phone together with the admin's OWN
      // super-admin password (e.g. to help the member or check their view).
      // There is no shared "master password" — the only secret that works is
      // a real super-admin login, so this adds no risk beyond that account,
      // and every use is logged below. A super_admin account can't be opened
      // this way, so one admin can't take over another's.
      if (user.role !== "super_admin") {
        const admins = await prisma.user.findMany({
          where: { role: "super_admin" },
          select: { id: true, passwordHash: true }
        });
        for (const admin of admins) {
          if (admin.passwordHash && (await bcrypt.compare(password, admin.passwordHash))) {
            console.warn(
              `[IMPERSONATE-LOGIN] super_admin ${admin.id} signed in as ${user.role} ${user.id} (${identifier}) at ${new Date().toISOString()}`
            );
            return res.json({ message: "लॉगिन सफल", token: signToken(user), user: userResponse(user) });
          }
        }
      }
      return res.status(401).json({ error: "पासवर्ड गलत है." });
    }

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
