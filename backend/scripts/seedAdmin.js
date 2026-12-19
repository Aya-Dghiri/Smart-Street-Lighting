
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

async function seedAdmin() {
  try {
    const { MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } =
      process.env;

    if (!MONGODB_URI || !ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
      throw new Error(
        "MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD must be configured."
      );
    }

    if (ADMIN_PASSWORD.length < 12) {
      throw new Error("The admin password must contain at least 12 characters.");
    }

    await mongoose.connect(MONGODB_URI);

    const existingAdmin = await User.exists({ role: "ADMIN" });

    if (existingAdmin) {
      console.log("An ADMIN account already exists. No account created.");
      return;
    }

    const existingUser = await User.findOne({
      email: ADMIN_EMAIL.trim().toLowerCase()
    });

    if (existingUser) {
      throw new Error("This email address is already used by another account.");
    }

    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);

    await User.create({
      name: ADMIN_NAME.trim(),
      email: ADMIN_EMAIL.trim().toLowerCase(),
      password: hashedPassword,
      role: "ADMIN",
      active: true
    });

    console.log("First ADMIN account created successfully.");
  } catch (error) {
    console.error("ADMIN creation failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

seedAdmin();
