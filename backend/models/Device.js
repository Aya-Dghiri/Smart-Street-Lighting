
const mongoose = require("mongoose");

const deviceSchema = new mongoose.Schema({
  deviceId: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  location: {
    type: String,
    default: "Non specifie"
  },
  powerWatts: {
    type: Number,
    default: null,
    min: 0.01
  },
  led: {
    type: Boolean,
    default: false
  },
  mode: {
    type: String,
    enum: ["automatic", "manual"],
    default: "automatic"
  },
  schedule: {
    enabled: {
      type: Boolean,
      default: true
    },
    onTime: {
      type: String,
      default: "19:00",
      match: /^([01]\d|2[0-3]):[0-5]\d$/
    },
    offTime: {
      type: String,
      default: "06:00",
      match: /^([01]\d|2[0-3]):[0-5]\d$/
    },
    timezone: {
      type: String,
      default: "Africa/Casablanca"
    }
  },
  automation: {
    threshold: {
      type: Number,
      default: 30,
      min: 0,
      max: 100
    },
    hysteresis: {
      type: Number,
      default: 5,
      min: 0,
      max: 50
    }
  },
  alertSettings: {
    lowLuminosity: {
      enabled: {
        type: Boolean,
        default: true
      },
      threshold: {
        type: Number,
        default: 15,
        min: 0,
        max: 100
      }
    },
    anomaly: {
      enabled: {
        type: Boolean,
        default: true
      }
    }
  },
  status: {
    type: String,
    enum: ["online", "offline"],
    default: "offline"
  },
  source: {
    type: String,
    enum: ["real", "simulated"],
    default: "simulated"
  },
  lastSeen: {
    type: Date,
    default: null
  },
  authorizedUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  }]
}, {
  timestamps: true
});

module.exports = mongoose.model("Device", deviceSchema);