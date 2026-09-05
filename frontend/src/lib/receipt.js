// AEWA receipt / ID-card PDFs — built client-side with jsPDF (dynamically
// imported so it stays out of the main bundle) and opened in a new tab / the
// browser PDF viewer, mirroring the old NSCT downloadSahyog.php flow.

import { assetUrl } from "@/lib/api";

const GREEN = [31, 122, 53];
const BLUE = [30, 64, 175];
const NAVY = [34, 57, 43];

const CAT = { A: "GOVT / CONTRACT", B: "PRIVATE", C: "PROFESSIONAL", D: "OTHERS" };
const CAT_TC = { A: "Govt / Contract", B: "Private", C: "Professional", D: "Others" };

const money = (n) => "Rs. " + Number(n || 0).toLocaleString("en-IN");
const fmtDate = (v) =>
  v ? new Date(v).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-") : "-";

async function imageDataUrl(url) {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

let _logoData;
async function logoDataUrl() {
  if (_logoData === undefined) _logoData = await imageDataUrl("/icons/icon-192.png");
  return _logoData;
}

function imgFormat(dataUrl) {
  const m = /^data:image\/([a-z0-9+]+)/i.exec(dataUrl || "");
  const f = (m ? m[1] : "").toUpperCase();
  return f === "JPG" ? "JPEG" : f;
}

async function openReceiptPdf({ categoryLabel, rows, thanks, title, filename }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a5", orientation: "landscape" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const mid = W / 2;

  // dashed border frame
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(1.4);
  doc.setLineDashPattern([3, 2], 0);
  doc.rect(16, 16, W - 32, H - 32);
  doc.setLineWidth(0.5);
  doc.rect(22, 22, W - 44, H - 44);
  doc.setLineDashPattern([], 0);

  // logo watermark
  const logo = await logoDataUrl();
  if (logo) {
    const s = 170;
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.3 }));
    doc.addImage(logo, "PNG", mid - s / 2, 128, s, s);
    doc.restoreGraphicsState();
  }

  // heading
  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.setFontSize(16);
  doc.text("AGRICULTURE EMPLOYEE ASSOCIATION", mid, 50, { align: "center" });
  const hw = doc.getTextWidth("AGRICULTURE EMPLOYEE ASSOCIATION");
  doc.setLineWidth(1);
  doc.line(mid - hw / 2, 56, mid + hw / 2, 56);

  doc.setFont("times", "normal");
  doc.setTextColor(...BLUE);
  doc.setFontSize(7.5);
  doc.text(
    "PAN No. AAKAA7218H    .    A Employee Charitable Society    .    Regd. No. FAI/0104/2020-2021",
    mid,
    71,
    { align: "center" }
  );
  doc.setFontSize(6);
  doc.text(
    "Awdhoot Nagar Colony, Near Deokali Bypass, Ayodhya (U.P.) 224001    |    Helpline: 9415488357    |    aeaup.2020@gmail.com",
    mid,
    82,
    { align: "center" }
  );

  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.setFontSize(9);
  doc.text(categoryLabel, mid, 102, { align: "center" });

  const x = 48;
  const xr = W - 48;
  let y = 126;
  doc.setTextColor(...BLUE);
  doc.setFontSize(8);
  rows.forEach(([k, v]) => {
    doc.setFont("times", "normal");
    doc.text(`${k} :  `, x, y);
    doc.setFont("times", "bold");
    doc.text(String(v ?? "-"), x + doc.getTextWidth(`${k} :  `), y);
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(0.4);
    doc.setLineDashPattern([1, 1.5], 0);
    doc.line(x, y + 6, xr, y + 6);
    doc.setLineDashPattern([], 0);
    y += 22;
  });

  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.setFontSize(13);
  doc.text(thanks, mid, y + 16, { align: "center" });

  doc.setProperties({ title });

  const url = doc.output("bloburl");
  const w = window.open(url, "_blank");
  if (!w) doc.save(filename);
}

export function openDonationReceipt(user, amount, date) {
  return openReceiptPdf({
    categoryLabel: `CATEGORY ${CAT[user.userType] || user.userType || "-"}`,
    rows: [
      ["Thank You For Donation To Sh./Smt./M/S", user.name],
      ["From Sh./Smt./M/S", user.fatherOrHusbandName],
      ["Mobile", user.phone],
      ["Email", user.email],
      ["Donated Amount", money(amount)],
      ["On", date],
      ["Transaction ID", user.paymentTransactionId || "-"],
      ["Cause For Donation", "SAHYOG"]
    ],
    thanks: "Thank You For Your Donation",
    title: `AEWA Donation Receipt - ${user.membershipId || user.name}`,
    filename: `AEWA-Receipt-${user.membershipId || "donation"}.pdf`
  });
}

export function openKanyadanReceipt(user, k) {
  return openReceiptPdf({
    categoryLabel: "KANYADAN SAHYOG",
    rows: [
      ["Kanyadan Sahyog For Daughter / Sister", k.daughterName],
      ["Member Sh./Smt./M/S", user.name],
      ["Membership ID", user.membershipId],
      ["District", k.district],
      ["Marriage Date", fmtDate(k.marriageDate)],
      ["Amount Sanctioned", k.amountSanctioned ? money(k.amountSanctioned) : "-"],
      ["Application Status", String(k.status || "-").toUpperCase()],
      ["Cause For Donation", "KANYADAN"]
    ],
    thanks: "Best Wishes For The Marriage",
    title: `AEWA Kanyadan Receipt - ${user.membershipId || user.name}`,
    filename: `AEWA-Kanyadan-${user.membershipId || "kanyadan"}.pdf`
  });
}

/** Builds the membership ID card as a real PDF and opens it in a new tab. */
export async function openIdCard(user) {
  const { jsPDF } = await import("jspdf");
  const W = 350;
  const H = 210;
  const doc = new jsPDF({ unit: "pt", format: [W, H], orientation: "landscape" });
  const GREY = [120, 125, 122];

  // card outline
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(1);
  doc.roundedRect(4, 4, W - 8, H - 8, 8, 8);

  // header band — logo + org (left), Regd. No. + Member ID (right)
  doc.setFillColor(...NAVY);
  doc.roundedRect(4, 4, W - 8, 50, 8, 8, "F");
  doc.rect(4, 38, W - 8, 16, "F");

  const logo = await logoDataUrl();
  if (logo) {
    try {
      doc.addImage(logo, imgFormat(logo) || "PNG", 14, 10, 34, 34);
    } catch {
      /* skip */
    }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("AGRICULTURE EMPLOYEE ASSOCIATION", 54, 23);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);
  doc.setTextColor(205, 216, 210);
  doc.text("Regd. No. FAI/01041/2020-2021", 54, 35);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  doc.setTextColor(205, 216, 210);
  doc.text("MEMBER ID", W - 14, 21, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(String(user.membershipId || "-"), W - 14, 34, { align: "right" });

  // photo (left) + signature under it (lower-left)
  const photoX = 16;
  const photoY = 66;
  const pw = 62;
  const ph = 76;
  doc.setDrawColor(200, 205, 202);
  doc.setLineWidth(0.6);
  doc.rect(photoX, photoY, pw, ph);
  const photo = user.profilePhotoUrl ? await imageDataUrl(assetUrl(user.profilePhotoUrl)) : null;
  if (photo) {
    try {
      doc.addImage(photo, imgFormat(photo) || "JPEG", photoX, photoY, pw, ph);
      doc.rect(photoX, photoY, pw, ph);
    } catch {
      /* skip */
    }
  } else {
    doc.setTextColor(...GREY);
    doc.setFontSize(7);
    doc.text("Photo", photoX + pw / 2, photoY + ph / 2, { align: "center" });
  }

  const signY = photoY + ph + 22;
  doc.setDrawColor(...GREY);
  doc.setLineWidth(0.5);
  doc.line(photoX, signY, photoX + pw + 8, signY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);
  doc.setTextColor(...GREY);
  doc.text("Signature", photoX, signY + 10);

  // details (right of photo) — no Category
  const dx = photoX + pw + 16;
  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(String(user.name || "-"), dx, photoY + 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...GREY);
  doc.text(String(user.designation || "-"), dx, photoY + 23);

  const rows = [
    ["Category", CAT_TC[user.userType] || user.userType || "-"],
    ["Mobile", user.phone || "-"],
    ["Head Quarter", user.headQuarter || "-"],
    ["Company", user.companyName || "-"],
    ["Reg. Date", fmtDate(user.joinedAt || user.createdAt)]
  ];
  let y = photoY + 39;
  doc.setFontSize(8);
  rows.forEach(([k, v]) => {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...GREY);
    doc.text(`${k}:`, dx, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...NAVY);
    doc.text(String(v), dx + 58, y);
    y += 13;
  });

  doc.setProperties({ title: `AEWA ID Card - ${user.membershipId || user.name}` });

  const url = doc.output("bloburl");
  const w = window.open(url, "_blank");
  if (!w) doc.save(`AEWA-IDCard-${user.membershipId || "member"}.pdf`);
}
