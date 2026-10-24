const path = require("path");
const PDFDocument = require("pdfkit");

// pdfkit's standard fonts (Helvetica etc.) only cover WinAnsi — no
// Devanagari glyphs and no ₹ glyph — so a Hindi campaign title or donor
// name rendered garbled. Noto Sans Devanagari covers both Latin and
// Devanagari (plus ₹) in one file, so it's used for every string here
// instead of switching fonts per field. No bold weight is shipped (this is
// the variable font's default instance only), so label/value is
// distinguished by color, not weight.
const FONT_PATH = path.join(__dirname, "..", "..", "assets", "fonts", "NotoSansDevanagari.ttf");
const FONT_NAME = "NotoSansDevanagari";

function buildReceiptPdfBuffer({ srNo, name, amount, campaignTitle, transactionId, date }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 56 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.registerFont(FONT_NAME, FONT_PATH);
    doc.font(FONT_NAME);

    doc.fontSize(20).fillColor("#1f7a35").text("AEWA", { align: "center" });
    doc.fontSize(10).fillColor("#555").text("Agriculture Employee Association", { align: "center" });
    doc.moveDown(1.5);
    doc
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.width - doc.page.margins.right, doc.y)
      .strokeColor("#d9a93d")
      .lineWidth(1.5)
      .stroke();
    doc.moveDown(1.2);
    doc.fontSize(16).fillColor("#20392b").text("Donation Receipt", { align: "center" });
    doc.moveDown(1.8);

    const rows = [
      ["Receipt No.", `#${srNo}`],
      ["Date", date],
      ["Donor Name", name],
      ["Campaign", campaignTitle],
      ["Amount", `₹${Number(amount || 0).toLocaleString("en-IN")}`],
      ["Transaction ID", transactionId]
    ];
    doc.fontSize(11);
    for (const [label, value] of rows) {
      doc.fillColor("#777").text(`${label}:`, { continued: true });
      doc.fillColor("#20392b").text(` ${value}`);
      doc.moveDown(0.6);
    }

    doc.moveDown(2);
    doc
      .fontSize(9)
      .fillColor("#999")
      .text("This is a system-generated receipt for your donation. Thank you for your support.", { align: "center" });

    doc.end();
  });
}

module.exports = { buildReceiptPdfBuffer };
