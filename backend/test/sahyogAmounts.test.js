// Sahyog amounts are admin-only: the public site and members see who was
// helped, where and when — not how much. All data is synthetic.
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { db, start, stop, call } = require("./helpers/app");

let member;
let admin;

beforeEach(() => {
  for (const m of ["user", "sahyog", "sahyogRegister", "district"]) db[m].rows.length = 0;
  member = { id: "u-m", name: "M", role: "member", status: "active", permissions: [], email: "m@example.test", createdAt: new Date() };
  admin = { id: "u-a", name: "A", role: "super_admin", status: "active", permissions: [], email: "a@example.test", createdAt: new Date() };
  db.user.rows.push({ ...member }, { ...admin });
  db.sahyog.rows.push(
    { id: "s1", alertNumber: 1, memberName: "One", district: "Gonda", amountCollected: 115000, status: "completed", date: new Date() },
    { id: "s2", alertNumber: 2, memberName: "Two", district: "Basti", amountCollected: 100000, status: "ongoing", date: new Date() }
  );
  db.sahyogRegister.rows.push({
    id: "r1", kind: "accident", periodHi: "2025", periodEn: "2025", visible: true, order: 0, flatAmount: 5000,
    rows: [{ date: "2025-01-01", name: "X", hq: "Y", amount: 5000 }, { name: "Z", amount: "" }], createdAt: new Date()
  });
});

before(start);
after(stop);

const hasAmount = (cases) => cases.some((c) => "amountCollected" in c);

test("anonymous visitors get cases without amounts or a total", async () => {
  const r = await call("GET", "/api/sahyog");
  assert.equal(r.status, 200);
  assert.equal(r.body.cases.length, 2);
  assert.equal(hasAmount(r.body.cases), false);
  assert.equal(r.body.totalDisbursed, undefined);
  assert.equal(r.body.cases[0].memberName !== undefined, true);
});

test("members don't get amounts either", async () => {
  const r = await call("GET", "/api/sahyog", { as: member });
  assert.equal(hasAmount(r.body.cases), false);
  assert.equal(r.body.totalDisbursed, undefined);
});

test("admins still get amounts and the total", async () => {
  const r = await call("GET", "/api/sahyog", { as: admin });
  assert.equal(hasAmount(r.body.cases), true);
  assert.equal(r.body.totalDisbursed, 215000);
});

test("public registers carry no per-row amounts or flat amount", async () => {
  const r = await call("GET", "/api/sahyog-registers");
  assert.equal(r.status, 200);
  const reg = r.body.registers[0];
  assert.equal(reg.flatAmount, undefined);
  assert.equal(reg.rows.length, 2);
  assert.equal(reg.rows.some((row) => "amount" in row), false);
  assert.equal(reg.rows[0].name, "X");
});

test("admin register endpoint keeps amounts", async () => {
  const r = await call("GET", "/api/sahyog-registers/admin/all", { as: admin });
  assert.equal(r.status, 200);
  assert.equal(r.body.registers[0].flatAmount, 5000);
  assert.equal(r.body.registers[0].rows[0].amount, 5000);
});
