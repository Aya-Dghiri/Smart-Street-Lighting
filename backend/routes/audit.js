const express = require("express");
const AuditLog = require("../models/AuditLog");

const {
  authenticateToken,
  requireRole
} = require("../middleware/auth");

const router = express.Router();

router.use(authenticateToken, requireRole("ADMIN"));

// Consult audit history: ADMIN only.
router.get("/", async (req, res) => {
  try {
    const readString = (name) => {
      const value = req.query[name];

      if (value === undefined) return undefined;

      if (typeof value !== "string" || !value.trim()) {
        return null;
      }

      return value.trim();
    };

    const rawPage = readString("page");
    const rawLimit = readString("limit");

    if (rawPage === null || rawLimit === null) {
      return res.status(400).json({
        error: "Invalid pagination parameters"
      });
    }

    if (
      (rawPage !== undefined && !/^\d+$/.test(rawPage)) ||
      (rawLimit !== undefined && !/^\d+$/.test(rawLimit))
    ) {
      return res.status(400).json({
        error: "Invalid pagination parameters"
      });
    }

    const page = rawPage === undefined ? 1 : Number(rawPage);
    const limit = rawLimit === undefined ? 50 : Number(rawLimit);

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 200 ||
      !Number.isSafeInteger((page - 1) * limit)
    ) {
      return res.status(400).json({
        error: "Invalid pagination parameters"
      });
    }

    const filter = {};

    for (const name of ["action", "resourceType", "resourceId"]) {
      const value = readString(name);

      if (value === null) {
        return res.status(400).json({
          error: `Invalid ${name} filter`
        });
      }

      if (value !== undefined) {
        filter[name] = value;
      }
    }

    const outcome = readString("outcome");

    if (
      outcome === null ||
      (outcome !== undefined &&
        !["SUCCESS", "FAILURE"].includes(outcome))
    ) {
      return res.status(400).json({
        error: "Invalid outcome filter"
      });
    }

    if (outcome !== undefined) {
      filter.outcome = outcome;
    }

    const rawFrom = readString("from");
    const rawTo = readString("to");

    if (rawFrom === null) {
      return res.status(400).json({
        error: "Invalid from date"
      });
    }

    if (rawTo === null) {
      return res.status(400).json({
        error: "Invalid to date"
      });
    }

    if (rawFrom !== undefined || rawTo !== undefined) {
      const createdAt = {};

      if (rawFrom !== undefined) {
        const from = new Date(rawFrom);

        if (Number.isNaN(from.getTime())) {
          return res.status(400).json({
            error: "Invalid from date"
          });
        }

        createdAt.$gte = from;
      }

      if (rawTo !== undefined) {
        const to = new Date(rawTo);

        if (Number.isNaN(to.getTime())) {
          return res.status(400).json({
            error: "Invalid to date"
          });
        }

        createdAt.$lte = to;
      }

      if (
        createdAt.$gte &&
        createdAt.$lte &&
        createdAt.$gte > createdAt.$lte
      ) {
        return res.status(400).json({
          error: "from date must be before to date"
        });
      }

      filter.createdAt = createdAt;
    }

    const [data, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      AuditLog.countDocuments(filter)
    ]);

    res.json({
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error("Audit retrieval error:", error.message);

    res.status(500).json({
      error: "Failed to retrieve audit logs"
    });
  }
});

module.exports = router;