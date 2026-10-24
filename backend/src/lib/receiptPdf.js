const PDFDocument = require("pdfkit");

// Plain Helvetica only — pdfkit's standard fonts have no Devanagari glyphs
// and no ₹ glyph in WinAnsi encoding, so the PDF (unlike the HTML email
// body) stays English-only with "Rs." instead of "₹" to avoid tofu boxes.
function buildReceiptPdfBuffer({ srNo, name, amount, campaignTitle, transactionId, date }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 56 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(20).fillColor("#1f7a35").font("Helvetica-Bold").text("AEWA", { align: "center" });
    doc.fontSize(10).fillColor("#555").font("Helvetica").text("Agriculture Employee Association", { align: "center" });
    doc.moveDown(1.5);
    doc
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.width - doc.page.margins.right, doc.y)
      .strokeColor("#d9a93d")
      .lineWidth(1.5)
      .stroke();
    doc.moveDown(1.2);
    doc.fontSize(16).fillColor("#20392b").font("Helvetica-Bold").text("Donation Receipt", { align: "center" });
    doc.moveDown(1.8);

    const rows = [
      ["Receipt No.", `#${srNo}`],
      ["Date", date],
      ["Donor Name", name],
      ["Campaign", campaignTitle],
      ["Amount", `Rs. ${Number(amount || 0).toLocaleString("en-IN")}`],
      ["Transaction ID", transactionId]
    ];
    doc.fontSize(11);
    for (const [label, value] of rows) {
      doc.font("Helvetica-Bold").fillColor("#444").text(`${label}:`, { continued: true });
      doc.font("Helvetica").fillColor("#20392b").text(` ${value}`);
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
