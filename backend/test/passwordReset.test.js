// "Forgot password": the reset email, the same answer for unknown accounts,
// one-time links, and that a reset link and a login token can't stand in for
// each other. All data is synthetic and in-memory; no email is really sent.
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const { db, start, stop, call, tokenFor, sentMail } = require("./helpers/app");

process.env.FRONTEND_URL = "https://site.example.test";

let member;

beforeEach(async () => {
  db.user.rows.length = 0;
  sentMail.length = 0;
  member = { id: "u-m1", name: "Member One", email: "m1@example.test", phone: "9000000011", pan: "AAAAA1111A", role: "member", status: "active", permissions: [], userType: "A", passwordHash: await bcrypt.hash("oldpass1", 4), createdAt: new Date() };
  db.user.rows.push(member);
});

before(start);
after(stop);

const settle = () => new Promise((resolve) => setImmediate(resolve));

async function requestLink(identifier) {
  const r = await call("POST", "/api/auth/forgot-password", { body: { identifier } });
  await settle();
  return r;
}

const tokenFromMail = (mail) => new URL(mail.resetUrl).searchParams.get("token");
const reset = (token, newPassword = "newpass1") =>
  call("POST", "/api/auth/reset-password", { body: { token, newPassword, confirmPassword: newPassword } });
const login = (password) => call("POST", "/api/auth/login", { body: { identifier: member.phone, password } });

test("a reset link is emailed to the account's own email, by phone or by email", async () => {
  for (const identifier of [member.phone, member.email]) {
    sentMail.length = 0;
    const r = await requestLink(identifier);
    assert.equal(r.status, 200);
    assert.equal(sentMail.length, 1);
    assert.equal(sentMail[0].kind, "passwordReset");
    assert.equal(sentMail[0].to, member.email);
    assert.match(sentMail[0].resetUrl, /^https:\/\/site\.example\.test\/reset-password\?token=/);
  }
});

test("an unknown account gets the same answer and no email", async () => {
  const known = await requestLink(member.phone);
  sentMail.length = 0;
  const unknown = await requestLink("9999999999");
  assert.equal(unknown.status, 200);
  assert.deepEqual(unknown.body, known.body);
  assert.equal(sentMail.length, 0);
});

test("the link sets a new password once, and signs out old sessions", async () => {
  const oldSession = tokenFor(member);
  await requestLink(member.phone);
  const token = tokenFromMail(sentMail[0]);

  const r = await reset(token);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await login("newpass1")).status, 200);
  assert.equal((await login("oldpass1")).status, 401);
  assert.equal((await call("GET", "/api/auth/me", { token: oldSession })).status, 401);

  // the same link again
  assert.equal((await reset(token, "another1")).status, 400);
  assert.equal((await login("newpass1")).status, 200);
});

test("bad, short or mismatched input is refused without changing the password", async () => {
  await requestLink(member.phone);
  const token = tokenFromMail(sentMail[0]);
  assert.equal((await reset("not-a-token")).status, 400);
  assert.equal((await reset(token, "123")).status, 400);
  const mismatch = await call("POST", "/api/auth/reset-password", { body: { token, newPassword: "newpass1", confirmPassword: "newpass2" } });
  assert.equal(mismatch.status, 400);
  assert.equal((await login("oldpass1")).status, 200);
});

test("a login token is not a reset link", async () => {
  assert.equal((await reset(tokenFor(member))).status, 400);
  assert.equal((await login("oldpass1")).status, 200);
});
