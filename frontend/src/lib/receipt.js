// AEWA receipt / ID-card PDFs — built client-side with jsPDF (dynamically
// imported so it stays out of the main bundle) and opened in a new tab / the
// browser PDF viewer, mirroring the old NSCT downloadSahyog.php flow.

import { assetUrl } from "@/lib/api";
import { bloodGroupLabel } from "@/lib/bloodGroup";
import { formatValidUntil } from "@/lib/validity";

const GREEN = [31, 122, 53];
const BLUE = [30, 64, 175];
const NAVY = [34, 57, 43];
const GOLD = [217, 154, 61];

// Show the finished PDF in an on-page preview before actually saving it, so
// the user can check it looks right first instead of a file just landing in
// Downloads. Built with plain DOM (not a React modal) since this file is
// called directly from onClick handlers across several unrelated pages.
// The overlay itself — not window.open — hosts the preview, so it's never
// popup-blocked; the in-modal Download button is its own fresh click, which
// keeps doc.save() safely tied to a real user gesture on mobile.
function previewThenSave(doc, filename) {
  const blobUrl = doc.output("bloburl");

  const overlay = document.createElement("div");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:9999;background:rgba(32,38,28,0.85);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;gap:14px;";

  const frame = document.createElement("iframe");
  frame.src = blobUrl;
  frame.title = filename;
  frame.style.cssText =
    "width:100%;max-width:640px;height:75vh;border:none;border-radius:10px;background:#fff;box-shadow:0 10px 40px rgba(0,0,0,0.4);";

  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:10px;";

  const cleanup = () => {
    if (overlay.parentNode) document.body.removeChild(overlay);
    URL.revokeObjectURL(blobUrl);
    document.removeEventListener("keydown", onKey);
  };
  function onKey(e) {
    if (e.key === "Escape") cleanup();
  }
  document.addEventListener("keydown", onKey);
  overlay.addEventListener("mousedown", (e) => {
    if (e.target === overlay) cleanup();
  });

  const downloadBtn = document.createElement("button");
  downloadBtn.type = "button";
  downloadBtn.textContent = "Download";
  downloadBtn.style.cssText =
    "background:#84AF50;color:#fff;font-weight:700;font-size:14px;padding:10px 26px;border-radius:8px;border:none;cursor:pointer;";
  downloadBtn.onclick = () => {
    doc.save(filename);
    cleanup();
  };

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "Close";
  closeBtn.style.cssText =
    "background:#fff;color:#20261C;font-weight:700;font-size:14px;padding:10px 26px;border-radius:8px;border:none;cursor:pointer;";
  closeBtn.onclick = cleanup;

  row.appendChild(downloadBtn);
  row.appendChild(closeBtn);
  overlay.appendChild(frame);
  overlay.appendChild(row);
  document.body.appendChild(overlay);
}

const money = (n) => "Rs. " + Number(n || 0).toLocaleString("en-IN");

// Amount in words, Indian numbering (lakh / crore). Whole rupees only.
function amountInWords(num) {
  const n = Math.floor(Math.abs(Number(num) || 0));
  if (n === 0) return "Zero Rupees Only";
  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x) => (x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? " " + ones[x % 10] : ""));
  const three = (x) => (x >= 100 ? ones[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " + two(x % 100) : "") : two(x));
  const parts = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n / 100000) % 100);
  const thousand = Math.floor((n / 1000) % 100);
  const hundred = n % 1000;
  if (crore) parts.push(three(crore) + " Crore");
  if (lakh) parts.push(two(lakh) + " Lakh");
  if (thousand) parts.push(two(thousand) + " Thousand");
  if (hundred) parts.push(three(hundred));
  return parts.join(" ") + " Rupees Only";
}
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

let _treasurerSigData;
async function treasurerSignatureDataUrl() {
  if (_treasurerSigData === undefined) _treasurerSigData = await imageDataUrl("/img/signatures/treasurer.png");
  return _treasurerSigData;
}

let _memberSigData;
async function memberSignatureDataUrl() {
  if (_memberSigData === undefined) _memberSigData = await imageDataUrl("/img/signatures/authorized-member.png");
  return _memberSigData;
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
    `Awdhoot Nagar Colony, Near Deokali Bypass, Ayodhya (U.P.) 224001    |    Helpline: 9415488357    |    ${ORG_EMAIL}`,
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

  previewThenSave(doc, filename);
}

// Faithful reproduction of the association's printed DONATION RECEIPT book —
// same headings, field lines and wording, with the member's details filled in.
// srNo is the payment's global sequential serial number (Payment.srNo) — the
// same number this receipt must carry in the physical book. Falls back to
// membershipId only for a payment predating this field (shouldn't happen for
// anything created after the srNo backfill, but keeps an old call site from
// printing a blank).
export async function openDonationReceipt(user, amount, date, srNo) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a5", orientation: "landscape" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const mid = W / 2;
  const L = 40;
  const R = W - 40;

  // solid green frame
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(3);
  doc.rect(14, 14, W - 28, H - 28);
  doc.setLineWidth(0.6);
  doc.rect(21, 21, W - 42, H - 42);

  // top row — Regd. No. (left), DONATION RECEIPT (centre), Date (right)
  doc.setFont("times", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...NAVY);
  doc.text("Regd. No.: FAI/01041/2020-2021", L, 40);
  doc.setFont("times", "normal");
  doc.setFontSize(8);
  doc.text("Sr. No.:", L, 54);
  doc.setFont("times", "bold");
  doc.setFontSize(12);
  doc.text(String(srNo ?? user.membershipId ?? "-"), L + 34, 55);

  doc.setFont("times", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text("DONATION RECEIPT", mid, 40, { align: "center" });
  const drw = doc.getTextWidth("DONATION RECEIPT");
  doc.setLineWidth(1);
  doc.line(mid - drw / 2, 44, mid + drw / 2, 44);

  doc.setFont("times", "normal");
  doc.setFontSize(9);
  doc.text(`Date : ${date || "................"}`, R, 40, { align: "right" });

  // logo watermark — faint, full-size, behind the whole receipt body
  const logo = await logoDataUrl();
  if (logo) {
    const s = 150;
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.08 }));
    doc.addImage(logo, "PNG", mid - s / 2, H / 2 - s / 2, s, s);
    doc.restoreGraphicsState();
  }

  // header logo — small, full-opacity, directly above the org name (a proper
  // letterhead mark, distinct from the faint watermark above)
  if (logo) {
    const hs = 28;
    doc.addImage(logo, imgFormat(logo) || "PNG", mid - hs / 2, 48, hs, hs);
  }

  // organisation block
  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.setFontSize(20);
  doc.text("AGRICULTURE EMPLOYEE ASSOCIATION", mid, 90, { align: "center" });

  doc.setFont("times", "normal");
  doc.setTextColor(...NAVY);
  doc.setFontSize(9);
  doc.text("PAN No.: AAKAA7218H", mid, 104, { align: "center" });
  doc.text("(A Employee Charitable Society)", mid, 115, { align: "center" });
  doc.setFont("times", "bold");
  doc.text("Office", mid, 126, { align: "center" });
  doc.setFont("times", "normal");
  doc.setFontSize(8.5);
  doc.text("Awdhoot Nagar Colony, Near Deokali Bypass, Ayodhya (U.P.) 224001", mid, 137, { align: "center" });
  doc.text(`Helpline No.: 9415488357   |   Email : ${ORG_EMAIL}`, mid, 148, { align: "center" });

  // fill-in lines
  const dotted = (x1, x2, y) => {
    doc.setDrawColor(120, 125, 122);
    doc.setLineWidth(0.5);
    doc.setLineDashPattern([1, 1.6], 0);
    doc.line(x1, y, x2, y);
    doc.setLineDashPattern([], 0);
  };
  const field = (label, value, x, y, endX) => {
    doc.setFont("times", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text(label, x, y);
    const lx = x + doc.getTextWidth(label) + 6;
    doc.setFont("times", "bold");
    doc.setFontSize(10.5);
    if (value) doc.text(String(value), lx + 2, y - 1.5);
    dotted(lx, endX, y + 1.5);
  };

  const addr = [user.address, user.postingDistrict?.name || user.district, user.state, user.pincode]
    .filter(Boolean)
    .join(", ");
  let y = 174;
  field("Received with thanks from", user.name, L, y, R);
  y += 22;
  field("S/O, D/O, W/O", user.fatherOrHusbandName, L, y, mid + 28);
  field("PAN No.:", user.pan, mid + 40, y, R);
  y += 22;
  field("Address", addr, L, y, R);
  y += 22;
  field("Online/NEFT/RTGS/Cash/Cheque No./Bank Draft", user.paymentTransactionId, L, y, R);
  y += 22;
  field("on", date, L, y, mid - 60);
  field("Bank of Rs.", Number(amount || 0).toLocaleString("en-IN"), mid - 46, y, R - 24);
  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.text("(in", R - 20, y);
  y += 22;
  field("words", amountInWords(amount), L, y, R - 14);
  doc.text(")", R - 12, y);
  y += 20;
  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text("towards the Corpus fund of the Society.", L, y);

  // signatures
  const sy = H - 40;
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.6);
  doc.line(L, sy - 4, L + 130, sy - 4);
  doc.line(R - 190, sy - 4, R, sy - 4);

  // scanned signatures, transparent background, sitting just above each line
  const treasurerSig = await treasurerSignatureDataUrl();
  if (treasurerSig) {
    const sigH = 26;
    const sigW = sigH * (374 / 97);
    const cx = L + 65; // centre of the L..L+130 line
    doc.addImage(treasurerSig, imgFormat(treasurerSig) || "PNG", cx - sigW / 2, sy - 8 - sigH, sigW, sigH);
  }
  const memberSig = await memberSignatureDataUrl();
  if (memberSig) {
    const sigH = 32;
    const sigW = sigH * (280 / 198);
    const cx = R - 95; // centre of the R-190..R line
    doc.addImage(memberSig, imgFormat(memberSig) || "PNG", cx - sigW / 2, sy - 8 - sigH, sigW, sigH);
  }

  doc.setFont("times", "bold");
  doc.setFontSize(9);
  doc.text("Sign. of Treasurer", L, sy + 8);
  doc.text("Sign. of Authorized Members of Society", R, sy + 8, { align: "right" });

  doc.setProperties({ title: `AEWA Donation Receipt - ${user.membershipId || user.name}` });
  previewThenSave(doc, `AEWA-Receipt-${user.membershipId || "donation"}.pdf`);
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

export const ORG_ADDRESS =
  "Awdhoot Nagar Colony, Near Deokali Bypass, Ayodhya (U.P.) 224001  |  Ph: 9415488357, 9628918829";
export const ORG_EMAIL = "aewa2020tech@gmail.com";
export const ORG_WEBSITE = "aewa2020.org.in";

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
  // 36pt (not 32) to fit a 3rd line (email + website) under the reg. number.
  const hb = 36;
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
  // 3 lines now (title/reg.no/email+site) sit a bit lower than the logo's
  // own vertical center (logo spans y 6-27, center ~16.5) — nudged all
  // three up ~3pt so the text block centers against the logo instead of
  // reading low.
  doc.text("AGRICULTURE EMPLOYEE ASSOCIATION (AEWA)", 32, 12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(4.3);
  doc.setTextColor(205, 216, 210);
  doc.text("Regd. No. FAI/01041/2020-2021", 32, 19.5);
  doc.setFontSize(3.9);
  doc.text(`Mail: ${ORG_EMAIL}  |  Website: ${ORG_WEBSITE}`, 32, 26);

  doc.setFontSize(3.9);
  doc.setTextColor(205, 216, 210);
  doc.text("MEMBER ID", W - 8, 16, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.4);
  doc.setTextColor(...GOLD);
  doc.text(String(user.membershipId || "-"), W - 8, 25, { align: "right" });

  // photo (left) — a natural passport-photo ratio (~3.5:4.5), cover-cropped
  // so an uploaded photo of any shape fills the box without stretching.
  const photoX = 9;
  const photoY = 42;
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

  // Only real fields — no invented filler just to make the grid even.
  // Left column: Mobile -> Email -> Head Quarter (+ Sub-Headquarter, but
  // only Category D actually has one). Right column: Blood Group -> State
  // -> Emergency No. -> Regd. Date, always.
  const leftCol = [
    ["Mobile", user.phone || "-"],
    ["Email", user.email || "-"],
    ["Head Quarter", orLegacy(user.headQuarter, user.workplace) || "-"]
  ];
  if (user.userType === "D") leftCol.push(["Sub-Headquarter", user.subHeadquarter || "-"]);

  const rightCol = [
    ["Blood Group", bloodGroupLabel(user.bloodGroup) || "-"],
    ["State", user.state || "-"],
    ["Emergency No.", user.nomineeMobile || "-"]
  ];
  const regdRow = ["Regd. Date", fmtDate(user.joinedAt || user.createdAt)];
  // Category D has 4 real items on each side, so Regd. Date pairs normally
  // as row 4. Every other category has only 3 on the left — pairing Regd.
  // Date there would leave that row's left cell empty (the "odd" look this
  // replaces), so instead it prints alone, in the left slot, on its own
  // trailing row below the 3 paired ones.
  if (user.userType === "D") rightCol.push(regdRow);

  const colGap = (W - 9 - dx) / 2;
  // Extra breathing room below the company name line before the bullet grid
  // starts — was flush enough to read as one crowded block.
  let gy = photoY + 35;
  const rowCount = Math.max(leftCol.length, rightCol.length);
  // 13pt rows, not 15 — the taller header (for the email/website line) pushed
  // photoY down 4pt, which left the last row's value text only 4pt above the
  // "Valid up to" line and they visibly overlapped. Tightening the 4 rows
  // buys back more than that 4pt without touching the card's W/H at all.
  for (let i = 0; i < rowCount; i++) {
    if (leftCol[i]) bulletRow(leftCol[i][0], leftCol[i][1], dx, gy);
    if (rightCol[i]) bulletRow(rightCol[i][0], rightCol[i][1], dx + colGap, gy);
    gy += 13;
  }
  if (user.userType !== "D") {
    bulletRow(regdRow[0], regdRow[1], dx, gy);
    gy += 13;
  }

  // validity line — full card width, centered, sitting in the white area
  // just above the footer (not inside the dark band)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.2);
  doc.setTextColor(...NAVY);
  // the member's actual cover date, not a fixed year
  const validTill = formatValidUntil(user.validUntil, "long");
  if (validTill) doc.text(`Valid up to ${validTill}`, W / 2, H - 22, { align: "center" });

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

  previewThenSave(doc, `AEWA-IDCard-${user.membershipId || "member"}.pdf`);
}
