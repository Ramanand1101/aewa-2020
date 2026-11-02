// Cover dates: the 30 November cycle, where joining or renewing from
// 1 October onward rolls to the following year's 30 November, and the
// launch-season floor that covers every registration to at least
// 30 November 2027.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { nextExpiryDate, registrationExpiryDate } = require(path.join(__dirname, "..", "src", "lib", "membership"));

const ymd = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");

test("before 1 October: the current year's 30 November", () => {
  assert.equal(ymd(nextExpiryDate(new Date(2027, 2, 15))), "2027-11-30");
  assert.equal(ymd(nextExpiryDate(new Date(2027, 8, 30, 23))), "2027-11-30");
});

test("from 1 October: the following year's 30 November", () => {
  assert.equal(ymd(nextExpiryDate(new Date(2026, 9, 1))), "2027-11-30");
  assert.equal(ymd(nextExpiryDate(new Date(2026, 9, 30))), "2027-11-30");
  assert.equal(ymd(nextExpiryDate(new Date(2026, 11, 15))), "2027-11-30");
});

test("registrations are covered to at least 30 Nov 2027", () => {
  for (const when of [new Date(2026, 0, 15), new Date(2026, 9, 30), new Date(2027, 5, 1)]) {
    assert.equal(ymd(registrationExpiryDate(when)), "2027-11-30");
  }
  assert.equal(ymd(registrationExpiryDate(new Date(2027, 9, 5))), "2028-11-30");
});
