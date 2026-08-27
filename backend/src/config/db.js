const mongoose = require("mongoose");

async function connectDB() {
  if (!process.env.MONGODB_URI) {
    console.warn("⚠️  MONGODB_URI not set — add it to .env");
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✔ MongoDB connected");
}

module.exports = connectDB;
