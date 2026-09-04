// AEWA receipt PDFs — built client-side with jsPDF (dynamically imported so it
// stays out of the main bundle) and opened in a new tab / the browser PDF
// viewer, mirroring the old NSCT downloadSahyog.php flow.

const GREEN = [31, 122, 53];
const BLUE = [30, 64, 175];

const CAT = { A: "GOVT / CONTRACT", B: "PRIVATE", C: "PROFESSIONAL", D: "OTHERS" };

const money = (n) => "Rs. " + Number(n || 0).toLocaleString("en-IN");
const fmtDate = (v) =>
  v ? new Date(v).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-") : "-";

let _logoData = null;
async function logoDataUrl() {
  if (_logoData) return _logoData;
  try {
    const res = await fetch("/icons/icon-192.png");
    const blob = await res.blob();
    _logoData = await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(blob);
    });
  } catch {
    _logoData = null;
  }
  return _logoData;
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
