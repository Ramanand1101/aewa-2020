const { PrismaClient } = require("@prisma/client");

// Single shared client for the whole process. `globalThis` guard keeps
// nodemon reloads in dev from opening a new pool every restart.
const prisma = globalThis.__aewaPrisma || new PrismaClient();
if (process.env.NODE_ENV !== "production") globalThis.__aewaPrisma = prisma;

module.exports = prisma;
