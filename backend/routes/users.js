
const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const {
  authenticateToken,
  requireRole
} = require("../middleware/auth");
const { recordAudit } = require("../services/auditService");

const router = express.Router();

router.use(authenticateToken, requireRole("ADMIN"));

// Create a USER account.
router.post("/", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      password.length < 12
    ) {
      return res.status(400).json({
        error: "Invalid user data"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        error: "Email already exists"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "USER",
      active: true
    });

    await recordAudit(req, {
      action: "USER_CREATED",
      resourceType: "USER",
      resourceId: user._id.toString(),
      details: {
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

    res.status(201).json({
      message: "User created successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "Email already exists" });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({ error: "Invalid user data" });
    }

    console.error("Create user error:", error.message);

    res.status(500).json({
      error: "Failed to create user"
    });
  }
});

// List users.
router.get("/", async (req, res) => {
  try {
    const users = await User.find()
      .select("-password")
      .sort({ createdAt: -1 });

    res.json(users);
  } catch (error) {
    console.error("Get users error:", error.message);

    res.status(500).json({
      error: "Failed to retrieve users"
    });
  }
});

// Update only the email address of an existing account.
router.patch("/:userId/email", async (req, res) => {
  try {
    const { email } = req.body;

    if (typeof email !== "string") {
      return res.status(400).json({ error: "A valid email address is required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      normalizedEmail.length > 254 ||
      !emailPattern.test(normalizedEmail)
    ) {
      return res.status(400).json({ error: "Invalid email address" });
    }

    const user = await User.findById(req.params.userId).select("_id name email role active");

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const collision = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: user._id }
    }).select("_id");

    if (collision) {
      return res.status(409).json({ error: "Email already exists" });
    }

    const oldEmail = user.email;

    user.email = normalizedEmail;
    await user.save();

    await recordAudit(req, {
      action: "USER_EMAIL_UPDATED",
      resourceType: "USER",
      resourceId: user._id.toString(),
      details: {
        oldEmail,
        newEmail: user.email
      }
    });

    return res.json({
      message: "Email updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "Email already exists" });
    }

    if (error.name === "CastError") {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    console.error("Update user email error:", error.message);
    return res.status(500).json({ error: "Failed to update user email" });
  }
});
// Activate or deactivate a USER account.
router.patch("/:userId/status", async (req, res) => {
  try {
    const { active } = req.body;

    if (typeof active !== "boolean") {
      return res.status(400).json({
        error: "active must be a boolean"
      });
    }

    const user = await User.findOneAndUpdate(
      {
        _id: req.params.userId,
        role: "USER"
      },
      {
        $set: { active }
      },
      {
        returnDocument: "after",
        runValidators: true
      }
    );

    if (!user) {
      return res.status(404).json({
        error: "User not found"
      });
    }

    await recordAudit(req, {
      action: active ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      resourceType: "USER",
      resourceId: user._id.toString(),
      details: {
        email: user.email,
        active: user.active
      }
    });

    res.json({
      message: active ? "User activated" : "User deactivated",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active
      }
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    console.error("Update user status error:", error.message);

    res.status(500).json({
      error: "Failed to update user status"
    });
  }
});

module.exports = router;
