
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const { authenticateToken } = require("../middleware/auth");
const { recordAudit } = require("../services/auditService");

const router = express.Router();

// Connexion utilisateur
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: "Email and password are required"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        error: "Authentication configuration error"
      });
    }

    const user = await User.findOne({
      email: normalizedEmail
    }).select("+password");

    if (!user || !user.active) {
      await recordAudit(req, {
        actorEmail: normalizedEmail,
        actorRole: null,
        action: "LOGIN_FAILURE",
        resourceType: "AUTH",
        details: {
          reason: !user ? "USER_NOT_FOUND" : "ACCOUNT_INACTIVE"
        },
        outcome: "FAILURE"
      });

      return res.status(401).json({
        error: "Invalid email or password"
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatches) {
      await recordAudit(req, {
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "LOGIN_FAILURE",
        resourceType: "AUTH",
        details: {
          reason: "INVALID_PASSWORD"
        },
        outcome: "FAILURE"
      });

      return res.status(401).json({
        error: "Invalid email or password"
      });
    }

    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );

    await recordAudit(req, {
      actorId: user._id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "LOGIN_SUCCESS",
      resourceType: "AUTH",
      details: {
        message: "User authenticated successfully"
      },
      outcome: "SUCCESS"
    });

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error("Login error:", error.message);

    res.status(500).json({
      error: "Login failed"
    });
  }
});

// Informations sur l'utilisateur connect‚
router.get("/me", authenticateToken, (req, res) => {
  res.json({
    user: req.user
  });
});

module.exports = router;