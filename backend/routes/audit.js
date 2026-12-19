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
    const page = req.query.page === undefined
      ? 1
      : Number(req.query.page);

    const limit = req.query.limit === undefined
      ? 50
      : Number(req.query.limit);

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 200
    ) {
      return res.status(400).json({
        error: "Invalid pagination parameters"
      });
    }

    const filter = {};

    if (req.query.action !== undefined) {
      if (!req.query.action.trim()) {
        return res.status(400).json({
          error: "Invalid action filter"
        });
      }

      filter.action = req.query.action.trim();
    }

    if (req.query.resourceType !== undefined) {
      if (!req.query.resourceType.trim()) {
        return res.status(400).json({
          error: "Invalid resourceType filter"
        });
      }

      filter.resourceType = req.query.resourceType.trim();
    }

    if (req.query.resourceId !== undefined) {
      if (!req.query.resourceId.trim()) {
        return res.status(400).json({
          error: "Invalid resourceId filter"
        });
      }

      filter.resourceId = req.query.resourceId.trim();
    }

    if (req.query.outcome !== undefined) {
      if (!["SUCCESS", "FAILURE"].includes(req.query.outcome)) {
        return res.status(400).json({
          error: "Invalid outcome filter"
        });
      }

      filter.outcome = req.query.outcome;
    }

    if (req.query.from !== undefined || req.query.to !== undefined) {
      const createdAt = {};

      if (req.query.from !== undefined) {
        const from = new Date(req.query.from);

        if (Number.isNaN(from.getTime())) {
          return res.status(400).json({
            error: "Invalid from date"
          });
        }

        createdAt.$gte = from;
      }

      if (req.query.to !== undefined) {
        const to = new Date(req.query.to);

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