const prisma = require("../prisma");
const { withMongoIds } = require("./serialize");
const { registrationExpiryDate } = require("./membership");
const { nextMembershipId, isMembershipIdConflict } = require("./membershipId");
const { normalizeTokens } = require("./txnDuplicate");
const { sendReceiptEmail, sendNewRegistrationAdminEmail, REGISTRATION_PENDING_NOTE } = require("./mailer");
const { reviewLinks } = require("./registrationReview");

// Shared by both ways of registering: the old one (payment screenshot sent
// with the form, routes/auth.routes.js) and online payment (form checked
// before paying, account created once Cashfree confirms — routes/
// gateway.routes.js).

const USER_TYPE_LIST = ["A", "B", "C", "D"];
// Prisma enum identifiers -> the pretty label the frontend sends/shows.
const BLOOD_GROUP_LIST = ["A_POS", "A_NEG", "B_POS", "B_NEG", "AB_POS", "AB_NEG", "O_POS", "O_NEG", "UNKNOWN"];

const FORM_FIELDS = [
  "name", "fatherOrHusbandName", "pan", "email", "phone", "userType", "dob", "gender", "bloodGroup",
  "nomineeName", "nomineeRelation", "nomineeMobile", "designation", "headQuarter", "subHeadquarter",
  "companyName", "state", "address", "pincode", "postingDistrict", "postingBlock", "referralSource"
];

const ACCOUNT_EXISTS = "इस ईमेल/मोबाइल/पैन नंबर से पहले से एक खाता मौजूद है.";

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

// What the frontend keeps about the logged-in member.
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

// A member must be an adult. Returns an error message for a missing/invalid,
// future, or under-18 date of birth, else null. The exact age (accounting for
// whether this year's birthday has passed) is what's checked, not just the year.
const MIN_AGE = 18;
function dobAgeError(dob) {
  const d = new Date(dob);
  if (isNaN(d.getTime())) return "कृपया सही जन्मतिथि चुनें (Please enter a valid date of birth).";
  const today = new Date();
  if (d > today) return "जन्मतिथि भविष्य की नहीं हो सकती (Date of birth can't be in the future).";
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  if (age < MIN_AGE) return `सदस्य की आयु कम से कम ${MIN_AGE} वर्ष होनी चाहिए (You must be at least ${MIN_AGE} years old to register).`;
  return null;
}

// The sign-up form's own fields (no payment ones). Returns an error message,
// or null when the form is acceptable.
function registrationFormError(body) {
  const { password, confirmPassword, userType, subHeadquarter, termsAccepted, bloodGroup, pan, phone, nomineeMobile, pincode } = body;
  const required = ["name", "fatherOrHusbandName", "pan", "email", "phone", "userType", "dob", "gender", "bloodGroup",
    "nomineeName", "nomineeRelation", "nomineeMobile", "designation", "headQuarter", "companyName", "state", "address",
    "pincode", "referralSource"];
  const missing = [...required.map((k) => body[k]), password, confirmPassword].some((v) => v === undefined || v === null || v === "");
  if (missing) return "सभी आवश्यक फ़ील्ड भरें (All required fields must be filled).";
  if (userType === "D" && !String(subHeadquarter || "").trim()) {
    return "कृपया उप-मुख्यालय/तहसील दर्ज करें (Please enter Sub-Headquarter/Tehsil).";
  }
  if (!termsAccepted) return "कृपया नियम व शर्तें स्वीकार करें (You must accept the Terms & Conditions).";
  if (!USER_TYPE_LIST.includes(userType)) return "अमान्य यूज़र टाइप (Invalid user type).";
  if (!BLOOD_GROUP_LIST.includes(bloodGroup)) return "कृपया रक्त समूह चुनें (Please select your blood group).";
  if (!/^[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}$/.test(pan)) return "अमान्य पैन नंबर (Invalid PAN number).";
  if (!/^\d{10}$/.test(phone)) return "मोबाइल नंबर 10 अंकों का होना चाहिए.";
  if (!/^\d{10}$/.test(nomineeMobile)) return "नॉमिनी का मोबाइल नंबर 10 अंकों का होना चाहिए.";
  if (!/^\d{6}$/.test(pincode)) return "पिनकोड 6 अंकों का होना चाहिए.";
  const ageError = dobAgeError(body.dob);
  if (ageError) return ageError;
  if (String(password).length < 6) return "पासवर्ड कम से कम 6 अक्षर का होना चाहिए.";
  if (password !== confirmPassword) return "पासवर्ड और कन्फर्म पासवर्ड मेल नहीं खाते.";
  return null;
}

// Just the form fields, as they're stored (also what an online-payment order
// keeps until the account can be created).
function pickRegistrationForm(body) {
  return Object.fromEntries(FORM_FIELDS.map((k) => [k, body[k]]));
}

async function accountExists({ email, phone, pan }) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { phone }, { pan: String(pan).toUpperCase() }] },
    select: { id: true }
  });
  return Boolean(existing);
}

// Creates the (pending) member, their registration Payment row, and sends the
// receipt + admin review emails. `payment`: { amount, transactionId,
// transactionIdCandidates, screenshotUrl, ocrVerified, bankVerified, method }.
// Throws { status: 409 } if the email/phone/PAN is already taken.
async function createRegisteredMember(form, passwordHash, payment) {
  const {
    name, fatherOrHusbandName, pan, email, phone, userType, dob, gender, bloodGroup, nomineeName, nomineeRelation,
    nomineeMobile, designation, headQuarter, subHeadquarter, companyName, state, address, pincode, postingDistrict,
    postingBlock, referralSource
  } = form;
  const txn = String(payment.transactionId || "").trim();
  const online = payment.method === "cashfree";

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
          paymentScreenshotUrl: payment.screenshotUrl || null,
          paymentTransactionId: txn || null,
          paymentTransactionIdCandidates: normalizeTokens(txn, payment.transactionIdCandidates),
          paymentAmount: payment.amount,
          paymentOcrVerified: payment.ocrVerified === true,
          paymentBankVerified: payment.bankVerified === true,
          membershipId,
          status: "pending",
          validUntil: registrationExpiryDate()
        },
        include: LOCATION_INCLUDE
      });
      break;
    } catch (err) {
      if (isMembershipIdConflict(err) && attempt < 5) continue;
      if (err?.code === "P2002") throw Object.assign(new Error(ACCOUNT_EXISTS), { status: 409 });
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
        screenshotUrl: payment.screenshotUrl || null,
        transactionId: txn || null,
        amount: payment.amount,
        ocrVerified: payment.ocrVerified === true,
        bankVerified: payment.bankVerified === true,
        notes: payment.notes || null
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
      amount: payment.amount,
      label: `Registration — Category ${userType}`,
      transactionId: txn,
      srNo: registrationPayment?.srNo,
      validUntil: user.validUntil,
      noteHtml: REGISTRATION_PENDING_NOTE
    }).catch((err) => console.error("[Register] receipt email failed:", err));
  }
  // One email to the admin inbox with everything needed to decide: the
  // details, the payment proof, and Approve / Reject / admin-panel links
  // (see lib/registrationReview.js).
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
      ["Amount paid", `₹${Number(payment.amount).toLocaleString("en-IN")}`],
      ["Transaction ID", txn || "—"],
      online
        ? ["Payment", payment.sandbox
          ? "SANDBOX TEST payment (Cashfree test mode) — NO real money received"
          : "Paid online (Cashfree) — confirmed by the gateway"]
        : ["OCR check (payer's device)", payment.ocrVerified === true ? "Matched" : "Not matched — check the screenshot"]
    ],
    screenshotUrl: payment.screenshotUrl || null,
    ...reviewLinks(user)
  }).catch((err) => console.error("[Register] new-registration email failed:", err));

  return { user, membershipId, registrationPayment };
}

module.exports = {
  registrationFormError,
  pickRegistrationForm,
  accountExists,
  createRegisteredMember,
  userResponse,
  ACCOUNT_EXISTS,
  LOCATION_INCLUDE
};
