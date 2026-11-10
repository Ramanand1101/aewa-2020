// Every email gets a plain-text copy of its HTML (fewer spam-filter points).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { htmlToText } = require("../src/lib/mailer");

test("htmlToText keeps rows, links and paragraphs readable", () => {
  const text = htmlToText(
    `<div style="x"><h2>Payment received</h2><p>Namaste Ram,<br>thank you.</p>` +
      `<table><tr><td style="a">Amount</td><td style="b">₹899</td></tr><tr><td>UTR</td><td>520154286095</td></tr></table>` +
      `<a href="https://aewa2020.org.in/admin" style="c">Open in admin panel</a><img src="x.png">` +
      `<p style="d">Agriculture Employee Association (AEWA) &amp; team</p></div>`
  );
  assert.equal(
    text,
    "Payment received\n\nNamaste Ram,\nthank you.\n\nAmount: ₹899\n\nUTR: 520154286095\n\nOpen in admin panel: https://aewa2020.org.in/admin\nAgriculture Employee Association (AEWA) & team"
  );
});
