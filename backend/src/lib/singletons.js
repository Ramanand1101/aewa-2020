const prisma = require("../prisma");

// HomeContent and PaymentConfig are single-row tables (id = "singleton").
// These mirror the old Mongoose `.getSingleton()` statics: create on first
// read using the schema defaults, then always return that one row.
async function getHomeContent() {
  return prisma.homeContent.upsert({
    where: { id: "singleton" },
    create: { id: "singleton" },
    update: {}
  });
}

async function getPaymentConfig() {
  return prisma.paymentConfig.upsert({
    where: { id: "singleton" },
    create: { id: "singleton" },
    update: {}
  });
}

module.exports = { getHomeContent, getPaymentConfig };
