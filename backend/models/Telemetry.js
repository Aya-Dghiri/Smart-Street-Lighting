
const mongoose = require("mongoose");

const telemetrySchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true
    },
    timestamp: {
      type: Date,
      required: true,
      index: true
    },
    source: {
      type: String,
      enum: ["real", "simulated"],
      required: true
    },
    luminosity: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    led: {
      type: Boolean,
      required: true
    }
  },
  {
    timestamps: true
  }
);

// Optimise les recherches historiques par lampadaire et période
telemetrySchema.index({ deviceId: 1, timestamp: -1 });

module.exports = mongoose.model("Telemetry", telemetrySchema);
