// A super admin can sign in to a member's account at the normal login form by
// entering the member's email/phone together with the admin's OWN password —
// no shared "master password" exists. All data is synthetic and in-memory.
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const { db, start, stop, call } = require("./helpers/app");

let superAdmin, member, admin2;

beforeEach(async () => {
  db.user.rows.length = 0;
  superAdmin = { id: "u-super", name: "Super", email: "super@example.test", phone: "9000000001", role: "super_admin", status: "active", permissions: [], userType: "A", passwordHash: await bcrypt.hash("adminPass9", 4), createdAt: new Date() };
  member = { id: "u-mem", name: "Member One", email: "mem@example.test", phone: "9000000002", role: "member", status: "active", permissions: [], userType: "A", passwordHash: await bcrypt.hash("memberPass1", 4), createdAt: new Date() };
  admin2 = { id: "u-super2", name: "Super Two", email: "super2@example.test", phone: "9000000003", role: "super_admin", status: "active", permissions: [], userType: "A", passwordHash: await bcrypt.hash("adminPass2", 4), createdAt: new Date() };
  db.user.rows.push(superAdmin, member, admin2);
});

before(start);
after(stop);

const login = (identifier, password) => call("POST", "/api/auth/login", { body: { identifier, password } });

test("member's own password still logs them in", async () => {
  const r = await login(member.phone, "memberPass1");
  assert.equal(r.status, 200);
  assert.equal(r.body.user.id, member.id);
});

test("admin's own password opens the member's account via their email or phone", async () => {
  for (const id of [member.email, member.phone]) {
    const r = await login(id, "adminPass9");
    assert.equal(r.status, 200);
    assert.equal(r.body.user.id, member.id, "the token is for the member, not the admin");
  }
});

test("a wrong password is still rejected — no magic value works", async () => {
  const r = await login(member.phone, "totally-wrong");
  assert.equal(r.status, 401);
});

test("the override cannot be used to open another super admin's account", async () => {
  // admin2's identifier + superAdmin's password must NOT grant access.
  const r = await login(admin2.phone, "adminPass9");
  assert.equal(r.status, 401);
});

test("a member's password does not work as an override on someone else", async () => {
  const other = { id: "u-mem2", name: "Member Two", email: "mem2@example.test", phone: "9000000004", role: "member", status: "active", permissions: [], userType: "A", passwordHash: await bcrypt.hash("memberPass2", 4), createdAt: new Date() };
  db.user.rows.push(other);
  const r = await login(other.phone, "memberPass1"); // member one's password
  assert.equal(r.status, 401);
});
