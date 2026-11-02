// In-memory stand-in for the Prisma client, covering just the query shapes
// the routes under test use (equality, in/not/gt/gte/lt/lte, hasSome,
// insensitive matching, OR). Lets the real Express routers run in tests
// without a database.

function sameValue(a, b) {
  if (a instanceof Date || b instanceof Date) return a != null && b != null && new Date(a).getTime() === new Date(b).getTime();
  return a === b;
}

function matchField(value, cond) {
  if (cond === null || typeof cond !== "object" || cond instanceof Date) return sameValue(value, cond);
  const ci = cond.mode === "insensitive";
  const eq = (a, b) => (ci && typeof a === "string" && typeof b === "string" ? a.toLowerCase() === b.toLowerCase() : sameValue(a, b));
  for (const [op, arg] of Object.entries(cond)) {
    if (op === "mode") continue;
    if (op === "equals" && !eq(value, arg)) return false;
    if (op === "in" && !arg.some((x) => eq(value, x))) return false;
    if (op === "not" && (arg === null ? value === null || value === undefined : eq(value, arg))) return false;
    if (op === "gt" && !(value != null && value > arg)) return false;
    if (op === "gte" && !(value != null && value >= arg)) return false;
    if (op === "lt" && !(value != null && value < arg)) return false;
    if (op === "lte" && !(value != null && value <= arg)) return false;
    if (op === "hasSome" && !(Array.isArray(value) && value.some((v) => arg.includes(v)))) return false;
    if (op === "startsWith" && !(typeof value === "string" && value.startsWith(arg))) return false;
  }
  return true;
}

function matches(row, where = {}) {
  return Object.entries(where).every(([k, cond]) => {
    if (k === "OR") return cond.some((w) => matches(row, w));
    if (k === "AND") return cond.every((w) => matches(row, w));
    return matchField(row[k], cond);
  });
}

let seq = 0;
const clone = (r) => (r ? structuredClone(r) : r);

// `unique` lists columns with a unique index — create() then fails like
// Postgres would, with Prisma's P2002 error naming the column.
function model(rows, defaults = () => ({}), unique = []) {
  const notFound = () => Object.assign(new Error("Record not found"), { code: "P2025" });
  return {
    rows,
    async findUnique({ where }) {
      return clone(rows.find((r) => matches(r, where)) || null);
    },
    async findFirst({ where, orderBy } = {}) {
      let list = rows.filter((r) => matches(r, where));
      if (orderBy?.createdAt === "asc") list = list.sort((a, b) => a.createdAt - b.createdAt);
      return clone(list[0] || null);
    },
    async findMany({ where, take } = {}) {
      const list = rows.filter((r) => matches(r, where));
      return clone(take ? list.slice(0, take) : list);
    },
    async count({ where } = {}) {
      return rows.filter((r) => matches(r, where)).length;
    },
    async create({ data }) {
      for (const col of unique) {
        if (data[col] != null && rows.some((r) => r[col] === data[col])) {
          throw Object.assign(new Error(`Unique constraint failed on ${col}`), { code: "P2002", meta: { target: [col] } });
        }
      }
      const row = { id: `id${++seq}`, createdAt: new Date(), updatedAt: new Date(), ...defaults(), ...data };
      rows.push(row);
      return clone(row);
    },
    async update({ where, data }) {
      const row = rows.find((r) => matches(r, where));
      if (!row) throw notFound();
      Object.assign(row, data, { updatedAt: new Date() });
      return clone(row);
    },
    async updateMany({ where, data }) {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    },
    async aggregate({ where, _sum = {} } = {}) {
      const list = rows.filter((r) => matches(r, where));
      const sum = {};
      for (const k of Object.keys(_sum)) sum[k] = list.reduce((n, r) => n + (Number(r[k]) || 0), 0);
      return { _sum: sum };
    },
    async deleteMany({ where }) {
      const keep = rows.filter((r) => !matches(r, where));
      const count = rows.length - keep.length;
      rows.splice(0, rows.length, ...keep);
      return { count };
    }
  };
}

function createFakePrisma() {
  const db = {
    user: model([], () => ({ role: "member", permissions: [], status: "pending", paymentTransactionIdCandidates: [] }), [
      "membershipId",
      "email",
      "phone",
      "pan"
    ]),
    payment: model([], () => ({ transactionIdCandidates: [], bankVerified: false, ocrVerified: false })),
    kanyadan: model([], () => ({ status: "applied", amountSanctioned: null, remarks: null })),
    district: model([]),
    bankSms: model([], () => ({ status: "unmatched" })),
    campaign: model([]),
    paymentConfig: model([]),
    contactMessage: model([], () => ({ status: "new" })),
    sahyog: model([], () => ({ status: "ongoing" })),
    sahyogRegister: model([], () => ({ visible: true, order: 0 })),
    gatewayOrder: model([], () => ({ status: "created" }))
  };
  db.paymentConfig.upsert = async ({ where, create }) => {
    const found = await db.paymentConfig.findUnique({ where });
    return found || db.paymentConfig.create({ data: create });
  };
  // Array form only — the operations are already-started promises.
  db.$transaction = async (ops) => Promise.all(ops);
  db.$connect = async () => {};
  return db;
}

module.exports = { createFakePrisma };
