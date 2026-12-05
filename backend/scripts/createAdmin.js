require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

async function createAdmin() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password || password.length < 12) {
    console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ chars) in .env first.");
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);

    const existing = await User.findOne({ email });
    if (existing) {
      existing.role = "admin";
      await existing.save();
      console.log("Existing account upgraded to admin:", email);
    } else {
      await User.create({
        name: "CYVORA Admin",
        email,
        password: await bcrypt.hash(password, 12),
        role: "admin",
      });
      console.log("Admin account created:", email);
    }
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await mongoose.disconnect();
    process.exit();
  }
}

createAdmin();
