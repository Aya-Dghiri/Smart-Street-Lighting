const express = require("express");
const mongoose = require("mongoose");

const Alert = require("../models/Alert");
const Device = require("../models/Device");

const {
  authenticateToken,
  requireRole
} = require("../middleware/auth");

const { recordAudit } = require("../services/auditService");

const router = express.Router();

router.use(authenticateToken);

const VALID_ALERT_TYPES = [
  "LOW_LUMINOSITY",
  "DEVICE_OFFLINE",
  "ANOMALY",
  "SIMULATED_FAULT"
];

const FAULT_TYPES = {
  LED_FAILURE: {
    message: "Simulated LED failure",
    severity: "CRITICAL"
  },
  SENSOR_FAILURE: {
    message: "Simulated luminosity sensor failure",
    severity: "WARNING"
  },
  POWER_FAILURE: {
    message: "Simulated power failure",
    severity: "CRITICAL"
  }
};

async function canAccessAlert(user, alert) {
  if (user.role === "ADMIN") return true;

  const device = await Device.findOne({
    deviceId: alert.deviceId
  }).select("authorizedUsers");

  if (!device) return false;

  return device.authorizedUsers.some(
    (userId) => userId.toString() === user.userId.toString()
  );
}

// Consult accessible alerts.
router.get("/", async (req, res) => {
  try {
    const filter = {};

    if (req.user.role === "USER") {
      const devices = await Device.find({
        authorizedUsers: req.user.userId
      }).select("deviceId");

      filter.deviceId = {
        $in: devices.map((device) => device.deviceId)
      };
    }

    if (req.query.deviceId !== undefined) {
      const deviceId = typeof req.query.deviceId === "string"
        ? req.query.deviceId.trim()
        : "";

      if (!deviceId) {
        return res.status(400).json({
          error: "deviceId cannot be empty"
        });
      }

      const device = await Device.findOne({ deviceId });

      if (!device) {
        return res.status(404).json({
          error: "Device not found"
        });
      }

      if (
        req.user.role !== "ADMIN" &&
        !device.authorizedUsers.some(
          (id) => id.toString() === req.user.userId.toString()
        )
      ) {
        return res.status(403).json({
          error: "You are not authorized to access this device"
        });
      }

      filter.deviceId = deviceId;
    }

    if (req.query.status !== undefined) {
      if (!["ACTIVE", "ACKNOWLEDGED", "RESOLVED"].includes(req.query.status)) {
        return res.status(400).json({
          error: "Invalid alert status"
        });
      }

      filter.status = req.query.status;
    }

    if (req.query.type !== undefined) {
      if (!VALID_ALERT_TYPES.includes(req.query.type)) {
        return res.status(400).json({
          error: "Invalid alert type"
        });
      }

      filter.type = req.query.type;
    }

    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    const limit = req.query.limit === undefined ? 50 : Number(req.query.limit);

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 200
    ) {
      return res.status(400).json({
        error: "page must be positive and limit must be between 1 and 200"
      });
    }

    const [data, total] = await Promise.all([
      Alert.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Alert.countDocuments(filter)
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
    console.error("Alert retrieval error:", error.message);
    res.status(500).json({
      error: "Failed to retrieve alerts"
    });
  }
});

// Simulate a fault on an authorized virtual streetlight.
router.post("/simulate/:deviceId", async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { faultType } = req.body || {};

    if (!Object.prototype.hasOwnProperty.call(FAULT_TYPES, faultType)) {
      return res.status(400).json({
        error: "Invalid faultType",
        allowedFaultTypes: Object.keys(FAULT_TYPES)
      });
    }

    const device = await Device.findOne({ deviceId });

    if (!device) {
      return res.status(404).json({
        error: "Device not found"
      });
    }

    if (
      req.user.role !== "ADMIN" &&
      !device.authorizedUsers.some(
        (id) => id.toString() === req.user.userId.toString()
      )
    ) {
      return res.status(403).json({
        error: "You are not authorized to simulate faults on this device"
      });
    }

    const existingAlert = await Alert.findOne({
      deviceId,
      type: "SIMULATED_FAULT",
      faultType,
      status: { $in: ["ACTIVE", "ACKNOWLEDGED"] }
    });

    if (existingAlert) {
      return res.status(200).json({
        message: "This simulated fault is already active",
        alert: existingAlert
      });
    }

    const fault = FAULT_TYPES[faultType];

    const alert = await Alert.create({
      deviceId,
      type: "SIMULATED_FAULT",
      faultType,
      source: "simulated",
      severity: fault.severity,
      message: fault.message,
      status: "ACTIVE"
    });

    await recordAudit(req, {
      action: "SIMULATED_FAULT_CREATED",
      resourceType: "ALERT",
      resourceId: alert._id.toString(),
      details: {
        deviceId,
        faultType,
        severity: fault.severity,
        source: "simulated"
      }
    });

    res.status(201).json({
      message: "Simulated fault created successfully",
      alert
    });
  } catch (error) {
    console.error("Simulated fault error:", error.message);
    res.status(500).json({
      error: "Failed to simulate fault"
    });
  }
});

// Update alert settings: ADMIN only.
router.put("/settings/:deviceId", requireRole("ADMIN"), async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { lowLuminosity, anomaly } = req.body || {};

    if (
      lowLuminosity === undefined &&
      anomaly === undefined
    ) {
      return res.status(400).json({
        error: "At least one alert setting is required"
      });
    }

    const updates = {};

    if (lowLuminosity !== undefined) {
      if (
        !lowLuminosity ||
        typeof lowLuminosity !== "object" ||
        Array.isArray(lowLuminosity)
      ) {
        return res.status(400).json({
          error: "lowLuminosity must be an object"
        });
      }

      const allowedKeys = ["enabled", "threshold"];

      if (Object.keys(lowLuminosity).some(
        (key) => !allowedKeys.includes(key)
      )) {
        return res.status(400).json({
          error: "Invalid lowLuminosity setting"
        });
      }

      if (
        lowLuminosity.enabled !== undefined &&
        typeof lowLuminosity.enabled !== "boolean"
      ) {
        return res.status(400).json({
          error: "lowLuminosity.enabled must be boolean"
        });
      }

      if (
        lowLuminosity.threshold !== undefined &&
        (
          typeof lowLuminosity.threshold !== "number" ||
          !Number.isFinite(lowLuminosity.threshold) ||
          lowLuminosity.threshold < 0 ||
          lowLuminosity.threshold > 100
        )
      ) {
        return res.status(400).json({
          error: "lowLuminosity.threshold must be between 0 and 100"
        });
      }

      if (lowLuminosity.enabled !== undefined) {
        updates["alertSettings.lowLuminosity.enabled"] =
          lowLuminosity.enabled;
      }

      if (lowLuminosity.threshold !== undefined) {
        updates["alertSettings.lowLuminosity.threshold"] =
          lowLuminosity.threshold;
      }
    }

    if (anomaly !== undefined) {
      if (
        !anomaly ||
        typeof anomaly !== "object" ||
        Array.isArray(anomaly) ||
        Object.keys(anomaly).length !== 1 ||
        typeof anomaly.enabled !== "boolean"
      ) {
        return res.status(400).json({
          error: "anomaly must contain a boolean enabled field"
        });
      }

      updates["alertSettings.anomaly.enabled"] = anomaly.enabled;
    }

    const device = await Device.findOneAndUpdate(
      { deviceId },
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );

    if (!device) {
      return res.status(404).json({
        error: "Device not found"
      });
    }

    await recordAudit(req, {
      action: "ALERT_SETTINGS_UPDATED",
      resourceType: "DEVICE",
      resourceId: device.deviceId,
      details: {
        updatedSettings: updates,
        alertSettings: device.alertSettings
      }
    });

    res.json({
      message: "Alert settings updated successfully",
      deviceId: device.deviceId,
      alertSettings: device.alertSettings
    });
  } catch (error) {
    console.error("Alert settings update error:", error.message);
    res.status(500).json({
      error: "Failed to update alert settings"
    });
  }
});

// Acknowledge an accessible alert.
router.patch("/:alertId/acknowledge", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.alertId)) {
      return res.status(400).json({ error: "Invalid alert ID" });
    }

    const alert = await Alert.findById(req.params.alertId);

    if (!alert) {
      return res.status(404).json({ error: "Alert not found" });
    }

    if (!(await canAccessAlert(req.user, alert))) {
      return res.status(403).json({
        error: "You are not authorized to access this alert"
      });
    }

    if (alert.status === "RESOLVED") {
      return res.status(409).json({
        error: "A resolved alert cannot be acknowledged"
      });
    }

    if (alert.status === "ACKNOWLEDGED") {
      return res.json({
        message: "Alert already acknowledged",
        alert
      });
    }

    alert.status = "ACKNOWLEDGED";
    alert.acknowledgedAt = new Date();
    alert.acknowledgedBy = req.user.userId;

    await alert.save();

    await recordAudit(req, {
      action: "ALERT_ACKNOWLEDGED",
      resourceType: "ALERT",
      resourceId: alert._id.toString(),
      details: {
        deviceId: alert.deviceId,
        alertType: alert.type,
        faultType: alert.faultType || null
      }
    });

    res.json({
      message: "Alert acknowledged successfully",
      alert
    });
  } catch (error) {
    console.error("Alert acknowledgement error:", error.message);
    res.status(500).json({
      error: "Failed to acknowledge alert"
    });
  }
});

// Resolve an accessible alert.
router.patch("/:alertId/resolve", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.alertId)) {
      return res.status(400).json({ error: "Invalid alert ID" });
    }

    const alert = await Alert.findById(req.params.alertId);

    if (!alert) {
      return res.status(404).json({ error: "Alert not found" });
    }

    if (!(await canAccessAlert(req.user, alert))) {
      return res.status(403).json({
        error: "You are not authorized to access this alert"
      });
    }

    if (alert.status === "RESOLVED") {
      return res.json({
        message: "Alert already resolved",
        alert
      });
    }

    alert.status = "RESOLVED";
    alert.resolvedAt = new Date();

    await alert.save();

    await recordAudit(req, {
      action: "ALERT_RESOLVED",
      resourceType: "ALERT",
      resourceId: alert._id.toString(),
      details: {
        deviceId: alert.deviceId,
        alertType: alert.type,
        faultType: alert.faultType || null
      }
    });

    res.json({
      message: "Alert resolved successfully",
      alert
    });
  } catch (error) {
    console.error("Alert resolution error:", error.message);
    res.status(500).json({
      error: "Failed to resolve alert"
    });
  }
});

module.exports = router;

