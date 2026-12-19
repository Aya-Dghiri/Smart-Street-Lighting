
const mongoose = require("mongoose");

const alertSchema = new mongoose.Schema({
  deviceId: {
    type: String,
    required: true,
    trim: true,
    index: true
  },

  type: {
    type: String,
    enum: [
      "LOW_LUMINOSITY",
      "DEVICE_OFFLINE",
      "ANOMALY",
      "SIMULATED_FAULT"
    ],
    required: true
  },

  faultType: {
    type: String,
    enum: [
      "LED_FAILURE",
      "SENSOR_FAILURE",
      "POWER_FAILURE"
    ],
    default: null
  },

  source: {
    type: String,
    enum: ["real", "simulated"],
    default: "real"
  },

  severity: {
    type: String,
    enum: ["INFO", "WARNING", "CRITICAL"],
    default: "WARNING"
  },

  message: {
    type: String,
    required: true,
    trim: true
  },

  value: {
    type: Number,
    default: null
  },

  threshold: {
    type: Number,
    default: null
  },

  status: {
    type: String,
    enum: ["ACTIVE", "ACKNOWLEDGED", "RESOLVED"],
    default: "ACTIVE"
  },

  acknowledgedAt: {
    type: Date,
    default: null
  },

  acknowledgedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },

  resolvedAt: {
    type: Date,
    default: null
  }

}, {
  timestamps: true
});

alertSchema.index({
  deviceId: 1,
  status: 1,
  createdAt: -1
});

alertSchema.index({
  type: 1,
  status: 1,
  createdAt: -1
});

alertSchema.index({
  deviceId: 1,
  faultType: 1,
  status: 1
});

module.exports = mongoose.model("Alert", alertSchema);