// AEWA receipt / ID-card PDFs — built client-side with jsPDF (dynamically
// imported so it stays out of the main bundle) and opened in a new tab / the
// browser PDF viewer, mirroring the old NSCT downloadSahyog.php flow.

import { assetUrl } from "@/lib/api";

const GREEN = [31, 122, 53];
const BLUE = [30, 64, 175];
const NAVY = [34, 57, 43];
const GOLD = [217, 154, 61];

const CAT = { A: "GOVT / CONTRACT", B: "PRIVATE", C: "PROFESSIONAL", D: "OTHERS" };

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

// jsPDF's addImage always stretches a photo to the exact width/height given —
// there's no CSS-style "object-fit: cover". Crop-to-fill on a canvas first so
// a photo whose aspect ratio doesn't match the target box isn't squashed.
function coverCropDataUrl(dataUrl, boxW, boxH) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const boxRatio = boxW / boxH;
        const srcRatio = img.width / img.height;
        let sx, sy, sw, sh;
        if (srcRatio > boxRatio) {
          sh = img.height;
          sw = sh * boxRatio;
          sx = (img.width - sw) / 2;
          sy = 0;
        } else {
          sw = img.width;
          sh = sw / boxRatio;
          sx = 0;
          sy = (img.height - sh) / 2;
        }
        // Keep the crop at the source's own resolution (never upscale a
        // low-res photo, never throw away detail from a high-res one) —
        // capped so a huge upload doesn't produce an oversized data URL.
        const MAX_DIM = 1200;
        const scale = Math.min(1, MAX_DIM / Math.max(sw, sh));
        const outW = Math.max(1, Math.round(sw * scale));
        const outH = Math.max(1, Math.round(sh * scale));
        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
        resolve(canvas.toDataURL("image/jpeg", 0.95));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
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
  doc.setFontSize(19);
  doc.text("AGRICULTURE EMPLOYEE ASSOCIATION", mid, 52, { align: "center" });
  const hw = doc.getTextWidth("AGRICULTURE EMPLOYEE ASSOCIATION");
  doc.setLineWidth(1.2);
  doc.line(mid - hw / 2, 59, mid + hw / 2, 59);

  doc.setFont("times", "normal");
  doc.setTextColor(...BLUE);
  doc.setFontSize(8.5);
  doc.text(
    "PAN No. AAKAA7218H    .    A Employee Charitable Society    .    Regd. No. FAI/0104/2020-2021",
    mid,
    74,
    { align: "center" }
  );
  doc.setFontSize(7);
  doc.text(
    "Awdhoot Nagar Colony, Near Deokali Bypass, Ayodhya (U.P.) 224001    |    Helpline: 9415488357    |    aeaup.2020@gmail.com",
    mid,
    86,
    { align: "center" }
  );

  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.setFontSize(12);
  doc.text(categoryLabel, mid, 108, { align: "center" });

  const x = 48;
  const xr = W - 48;
  let y = 134;
  rows.forEach(([k, v]) => {
    doc.setFont("times", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(90, 95, 92);
    doc.text(`${k} :  `, x, y);
    doc.setFont("times", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text(String(v ?? "-"), x + doc.getTextWidth(`${k} :  `), y);
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(0.5);
    doc.setLineDashPattern([1, 1.5], 0);
    doc.line(x, y + 7, xr, y + 7);
    doc.setLineDashPattern([], 0);
    y += 26;
  });

  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.setFontSize(15);
  doc.text(thanks, mid, y + 16, { align: "center" });

  doc.setProperties({ title });

  // jsPDF's own save() (blob + a hidden <a download> click) works reliably on
  // both desktop and mobile browsers — window.open() after these awaited
  // image fetches is no longer tied closely enough to the click to count as
  // "user-initiated" on mobile Safari/Chrome, so it silently gets blocked.
  doc.save(filename);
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

export const ORG_ADDRESS = "Awdhoot Nagar Colony, Near Deokali Bypass, Ayodhya (U.P.) 224001";

/** Builds the membership ID card as a real PDF and opens it in a new tab. */
export async function openIdCard(user, categoryLabel) {
  const { jsPDF } = await import("jspdf");
  // Standard visiting-card ratio (3.5 x 2 in), stretched a bit taller so the
  // field grid and the validity line both get breathing room.
  const W = 252;
  const H = 152;
  const doc = new jsPDF({ unit: "pt", format: [W, H], orientation: "landscape" });
  const GREY = [120, 125, 122];

  // card outline
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.8);
  doc.roundedRect(2, 2, W - 4, H - 4, 6, 6);

  // header band — logo + org (left), Member ID (right)
  const hb = 32;
  doc.setFillColor(...NAVY);
  doc.roundedRect(2, 2, W - 4, hb, 6, 6, "F");
  doc.rect(2, hb - 10, W - 4, 12, "F");

  // gold accent divider under the header — the one flourish that reads "premium"
  doc.setFillColor(...GOLD);
  doc.rect(2, 2 + hb, W - 4, 2, "F");

  const logo = await logoDataUrl();
  if (logo) {
    try {
      doc.addImage(logo, imgFormat(logo) || "PNG", 7, 6, 21, 21);
    } catch {
      /* skip */
    }

    // faint watermark, centered in the white body area, behind everything
    // drawn after this point (photo, name, grid, validity line)
    try {
      const wmSize = 80;
      doc.saveGraphicsState();
      doc.setGState(new doc.GState({ opacity: 0.07 }));
      doc.addImage(logo, imgFormat(logo) || "PNG", (W - wmSize) / 2, 45, wmSize, wmSize);
      doc.restoreGraphicsState();
    } catch {
      /* skip */
    }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6);
  doc.text("AGRICULTURE EMPLOYEE ASSOCIATION (AEWA)", 32, 15);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(4.3);
  doc.setTextColor(205, 216, 210);
  doc.text("Regd. No. FAI/01041/2020-2021", 32, 22.5);

  doc.setFontSize(3.9);
  doc.setTextColor(205, 216, 210);
  doc.text("MEMBER ID", W - 8, 12.5, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.4);
  doc.setTextColor(...GOLD);
  doc.text(String(user.membershipId || "-"), W - 8, 21.5, { align: "right" });

  // photo (left) — a natural passport-photo ratio (~3.5:4.5), cover-cropped
  // so an uploaded photo of any shape fills the box without stretching.
  const photoX = 9;
  const photoY = 38;
  const pw = 38;
  const ph = 48;
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.8);
  doc.rect(photoX, photoY, pw, ph);
  const photoRaw = user.profilePhotoUrl ? await imageDataUrl(assetUrl(user.profilePhotoUrl)) : null;
  const photo = photoRaw ? await coverCropDataUrl(photoRaw, pw - 2, ph - 2) : null;
  if (photo) {
    try {
      doc.addImage(photo, imgFormat(photo) || "JPEG", photoX + 1, photoY + 1, pw - 2, ph - 2);
    } catch {
      /* skip */
    }
  } else {
    doc.setTextColor(...GREY);
    doc.setFontSize(5);
    doc.text("Photo", photoX + pw / 2, photoY + ph / 2, { align: "center" });
  }

  // details (right of photo) — name + designation + a large, prominent
  // company name, then a tidy two-column grid
  const dx = photoX + pw + 11;
  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(String(user.name || "-"), dx, photoY + 7);

  // Accounts migrated from before Designation/Head Quarter existed have a
  // literal "-" placeholder there — fall back to the old Profession/Workplace.
  const orLegacy = (v, legacy) => (v && v !== "—" ? v : legacy);

  doc.setFont("helvetica", "italic");
  doc.setFontSize(5.4);
  doc.setTextColor(...GREEN);
  doc.text(String(orLegacy(user.designation, user.profession) || "-"), dx, photoY + 14.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.4);
  doc.setTextColor(90, 95, 92);
  doc.text(String(user.companyName || "-"), dx, photoY + 20.5);

  function bulletRow(label, value, x, y) {
    // gold dot centered on the label's own cap-height, not on the baseline —
    // sitting it on the baseline made it look like it hung below the letters
    doc.setFillColor(...GOLD);
    doc.circle(x + 1.2, y - 4.3, 1.2, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(4.6);
    doc.setTextColor(...GREY);
    doc.text(label.toUpperCase(), x + 5, y - 3);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.6);
    doc.setTextColor(...NAVY);
    doc.text(String(value ?? "-"), x + 5, y + 4);
  }

  const fields = [
    ["Mobile", user.phone || "-"],
    ["Head Quarter", orLegacy(user.headQuarter, user.workplace) || "-"],
    ["State", user.state || "-"],
    ["Email", user.email || "-"],
    ["Emergency No.", user.nomineeMobile || "-"]
  ];
  if (user.userType === "D") fields.push(["Sub-Headquarter", user.subHeadquarter || "-"]);
  fields.push(["Reg. Date", fmtDate(user.joinedAt || user.createdAt)]);

  const colGap = (W - 9 - dx) / 2;
  let gy = photoY + 30;
  for (let i = 0; i < fields.length; i += 2) {
    bulletRow(fields[i][0], fields[i][1], dx, gy);
    if (fields[i + 1]) bulletRow(fields[i + 1][0], fields[i + 1][1], dx + colGap, gy);
    gy += 15;
  }

  // validity line — full card width, centered, sitting in the white area
  // just above the footer (not inside the dark band)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.2);
  doc.setTextColor(...NAVY);
  doc.text("Valid up to 30 November 2027", W / 2, H - 22, { align: "center" });

  // footer band — the association's registered address, then the standard notice
  const fb = 16;
  doc.setFillColor(...NAVY);
  doc.roundedRect(2, H - 2 - fb, W - 4, fb, 6, 6, "F");
  doc.rect(2, H - 2 - fb, W - 4, fb / 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(3.9);
  doc.setTextColor(...GOLD);
  doc.text(ORG_ADDRESS, W / 2, H - 2 - fb + 6.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(3.5);
  doc.setTextColor(205, 216, 210);
  doc.text("This card is the property of AEWA — if found, please return.", W / 2, H - 2 - fb + 12.5, {
    align: "center"
  });

  doc.setProperties({ title: `AEWA ID Card - ${user.membershipId || user.name}` });

  // See the comment in openReceiptPdf — save() works reliably on mobile,
  // window.open() after these awaited image fetches often doesn't.
  doc.save(`AEWA-IDCard-${user.membershipId || "member"}.pdf`);
}
