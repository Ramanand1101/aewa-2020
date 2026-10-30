// Cover dates: the normal 30 November cycle, and the launch-season rule that
// a registration before December 2026 is covered to 30 November 2027.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { nextExpiryDate, registrationExpiryDate } = require(path.join(__dirname, "..", "src", "lib", "membership"));

const ymd = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");

test("registering now or any time before December 2026 covers to 30 Nov 2027", () => {
  for (const when of [new Date(2026, 9, 30), new Date(2026, 10, 30, 22), new Date(2026, 0, 15)]) {
    assert.equal(ymd(registrationExpiryDate(when)), "2027-11-30");
  }
});

test("from December 2026 registrations follow the normal cycle", () => {
  assert.equal(ymd(registrationExpiryDate(new Date(2026, 11, 1))), "2027-11-30");
  assert.equal(ymd(registrationExpiryDate(new Date(2027, 5, 1))), "2027-11-30");
  assert.equal(ymd(registrationExpiryDate(new Date(2027, 11, 1))), "2028-11-30");
});

test("renewals keep the normal cycle", () => {
  assert.equal(ymd(nextExpiryDate(new Date(2026, 9, 30))), "2026-11-30");
  assert.equal(ymd(nextExpiryDate(new Date(2026, 11, 1))), "2027-11-30");
});
