
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const mqtt = require("mqtt");
const cors = require("cors");

const Telemetry = require("./models/Telemetry");
const Device = require("./models/Device");
const { recordAudit } = require("./services/auditService");

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const alertRoutes = require("./routes/alerts");
const auditRoutes = require("./routes/audit");

const {
  processTelemetryAlerts,
  createOfflineAlert,
  resolveOfflineAlert,
  resolveDeviceAlerts
} = require("./services/alertService");

const {
  authenticateToken,
  requireRole
} = require("./middleware/auth");

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

// Express 5 laisse req.body indéfini quand la requête n'a pas de corps JSON.
app.use((req, res, next) => {
  if (req.body === undefined) {
    req.body = {};
  }
  next();
});

const PORT = process.env.PORT || 3000;
const OFFLINE_TIMEOUT = 30 * 1000;
const MQTT_PREFIX = process.env.MQTT_TOPIC_PREFIX;
const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 200;
const AUTOMATION_CHECK_INTERVAL = 5000;
const AUTOMATION_RETRY_DELAY = 30000;

if (!process.env.MQTT_HOST || !MQTT_PREFIX) {
  throw new Error("MQTT_HOST or MQTT_TOPIC_PREFIX is missing in .env");
}

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is missing in .env");
}

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/audit", auditRoutes);

// Mémorise les commandes automatiques en attente de confirmation.
const pendingAutomationCommands = new Map();

// Vérifier les droits d'accès à un lampadaire.
const canAccessDevice = (user, device) => {
  if (user.role === "ADMIN") {
    return true;
  }

  return device.authorizedUsers.some(
    (userId) => userId.toString() === user.userId.toString()
  );
};

// Récupérer l'heure actuelle dans le fuseau du lampadaire.
function getDeviceTime(timezone, date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone || "Africa/Casablanca",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);

  const hour = Number(parts.find((part) => part.type === "hour").value);
  const minute = Number(parts.find((part) => part.type === "minute").value);

  return hour * 60 + minute;
}

// Vérifier si l'heure actuelle est comprise dans la plage horaire.
function isWithinSchedule(schedule, date = new Date()) {
  if (!schedule || schedule.enabled === false) {
    return true;
  }

  const onTime = schedule.onTime || "19:00";
  const offTime = schedule.offTime || "06:00";
  const timezone = schedule.timezone || "Africa/Casablanca";

  const start =
    Number(onTime.slice(0, 2)) * 60 +
    Number(onTime.slice(3, 5));

  const end =
    Number(offTime.slice(0, 2)) * 60 +
    Number(offTime.slice(3, 5));

  const current = getDeviceTime(timezone, date);

  if (start === end) {
    return true;
  }

  if (start < end) {
    return current >= start && current < end;
  }

  return current >= start || current < end;
}

// Déterminer l'état LED souhaité selon les paramètres automatiques.
function calculateAutomaticLed(
  device,
  luminosity,
  currentLed,
  date = new Date()
) {
  if (device.mode !== "automatic") {
    return currentLed;
  }

  if (!isWithinSchedule(device.schedule, date)) {
    return false;
  }

  const threshold = device.automation?.threshold ?? 30;
  const hysteresis = device.automation?.hysteresis ?? 5;

  if (currentLed === false && luminosity <= threshold) {
    return true;
  }

  if (currentLed === true && luminosity >= threshold + hysteresis) {
    return false;
  }

  return currentLed;
}

// Envoyer une commande automatique à l'ESP32.
function publishAutomaticCommand(device, requestedLedState) {
  if (!mqttClient.connected) {
    console.warn(
      "Automatic command skipped: MQTT disconnected -",
      device.deviceId
    );
    return;
  }

  const deviceId = device.deviceId;
  const previousCommand = pendingAutomationCommands.get(deviceId);

  if (previousCommand && previousCommand.led === requestedLedState) {
    const elapsed = Date.now() - previousCommand.timestamp;

    if (elapsed < AUTOMATION_RETRY_DELAY) {
      return;
    }
  }

  const topic = `${MQTT_PREFIX}/${deviceId}/command`;

  const payload = {
    deviceId,
    command: "LED_SET",
    led: requestedLedState,
    timestamp: new Date().toISOString()
  };

  pendingAutomationCommands.set(deviceId, {
    led: requestedLedState,
    timestamp: Date.now()
  });

  mqttClient.publish(
    topic,
    JSON.stringify(payload),
    { qos: 1, retain: false },
    (error) => {
      if (error) {
        console.error(
          "Automatic MQTT command error:",
          deviceId,
          error.message
        );

        const current = pendingAutomationCommands.get(deviceId);

        if (current && current.led === requestedLedState) {
          pendingAutomationCommands.delete(deviceId);
        }

        return;
      }

      console.log(
        `Automatic LED command published: ${deviceId} -> ${requestedLedState ? "ON" : "OFF"}`
      );
    }
  );
}

// Appliquer le moteur automatique à une mesure reçue.
function processAutomaticControl(device, telemetry) {
  if (device.mode !== "automatic") {
    return;
  }

  const requestedLedState = calculateAutomaticLed(
    device,
    telemetry.luminosity,
    device.led
  );

  if (requestedLedState !== device.led) {
    publishAutomaticCommand(device, requestedLedState);
  }
}

// Vérifier que la dernière télémétrie est suffisamment récente.
function isTelemetryFresh(device, telemetry) {
  if (
    !device ||
    !telemetry ||
    device.status !== "online" ||
    !device.lastSeen ||
    !telemetry.timestamp
  ) {
    return false;
  }

  const now = Date.now();
  const lastSeenTime = new Date(device.lastSeen).getTime();
  const telemetryTime = new Date(telemetry.timestamp).getTime();

  if (
    !Number.isFinite(lastSeenTime) ||
    !Number.isFinite(telemetryTime)
  ) {
    return false;
  }

  const lastSeenAge = now - lastSeenTime;
  const telemetryAge = now - telemetryTime;

  return (
    lastSeenAge >= 0 &&
    lastSeenAge <= OFFLINE_TIMEOUT &&
    telemetryAge >= 0 &&
    telemetryAge <= OFFLINE_TIMEOUT
  );
}

// API test.
app.get("/", (req, res) => {
  res.json({
    message: "Smart Street Lighting API is running",
    status: "OK"
  });
});

// Construire les filtres communs de télémétrie.
async function buildTelemetryFilter(req) {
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
      return { error: "deviceId cannot be empty" };
    }

    const device = await Device.findOne({ deviceId });

    if (!device) {
      return { error: "Device not found", status: 404 };
    }

    if (!canAccessDevice(req.user, device)) {
      return {
        error: "You are not authorized to access this device",
        status: 403
      };
    }

    filter.deviceId = deviceId;
  }

  if (req.query.from !== undefined || req.query.to !== undefined) {
    filter.timestamp = {};

    if (req.query.from !== undefined) {
      const from = new Date(req.query.from);

      if (Number.isNaN(from.getTime())) {
        return { error: "Invalid from date" };
      }

      filter.timestamp.$gte = from;
    }

    if (req.query.to !== undefined) {
      const to = new Date(req.query.to);

      if (Number.isNaN(to.getTime())) {
        return { error: "Invalid to date" };
      }

      filter.timestamp.$lte = to;
    }

    if (
      filter.timestamp.$gte &&
      filter.timestamp.$lte &&
      filter.timestamp.$gte > filter.timestamp.$lte
    ) {
      return {
        error: "The from date must be earlier than or equal to the to date"
      };
    }
  }

  return { filter };
}

// Valider les paramètres de pagination.
function getPagination(req) {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined
    ? DEFAULT_LIMIT
    : Number(req.query.limit);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > MAX_LIMIT
  ) {
    return {
      error: `page must be a positive integer and limit must be between 1 and ${MAX_LIMIT}`
    };
  }

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
}

// Consulter l'historique des mesures.
app.get("/api/telemetry", authenticateToken, async (req, res) => {
  try {
    const result = await buildTelemetryFilter(req);

    if (result.error) {
      return res.status(result.status || 400).json({
        error: result.error
      });
    }

    const pagination = getPagination(req);

    if (pagination.error) {
      return res.status(400).json({
        error: pagination.error
      });
    }

    const { filter } = result;
    const { page, limit, skip } = pagination;

    const [data, total] = await Promise.all([
      Telemetry.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Telemetry.countDocuments(filter)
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
    console.error("Telemetry retrieval error:", error.message);
    res.status(500).json({ error: "Failed to retrieve telemetry" });
  }
});

// Statistiques MongoDB.
app.get("/api/telemetry/stats", authenticateToken, async (req, res) => {
  try {
    const result = await buildTelemetryFilter(req);

    if (result.error) {
      return res.status(result.status || 400).json({
        error: result.error
      });
    }

    const stats = await Telemetry.aggregate([
      { $match: result.filter },
      {
        $group: {
          _id: null,
          totalMeasurements: { $sum: 1 },
          averageLuminosity: { $avg: "$luminosity" },
          minimumLuminosity: { $min: "$luminosity" },
          maximumLuminosity: { $max: "$luminosity" },
          ledOnCount: {
            $sum: { $cond: [{ $eq: ["$led", true] }, 1, 0] }
          },
          ledOffCount: {
            $sum: { $cond: [{ $eq: ["$led", false] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          _id: 0,
          totalMeasurements: 1,
          averageLuminosity: { $round: ["$averageLuminosity", 2] },
          minimumLuminosity: 1,
          maximumLuminosity: 1,
          ledOnCount: 1,
          ledOffCount: 1
        }
      }
    ]);

    res.json({
      filters: {
        deviceId: req.query.deviceId || null,
        from: req.query.from || null,
        to: req.query.to || null
      },
      statistics: stats[0] || {
        totalMeasurements: 0,
        averageLuminosity: null,
        minimumLuminosity: null,
        maximumLuminosity: null,
        ledOnCount: 0,
        ledOffCount: 0
      }
    });
  } catch (error) {
    console.error("Telemetry statistics error:", error.message);
    res.status(500).json({
      error: "Failed to retrieve telemetry statistics"
    });
  }
});


// Estimation de la consommation et des economies d'energie.
app.get("/api/energy/stats", authenticateToken, async (req, res) => {
  try {
    const result = await buildTelemetryFilter(req);

    if (result.error) {
      return res.status(result.status || 400).json({
        error: result.error
      });
    }

    const telemetryRecords = await Telemetry.find(result.filter)
      .sort({ deviceId: 1, timestamp: 1 })
      .lean();

    const deviceQuery = {};

    if (result.filter.deviceId !== undefined) {
      deviceQuery.deviceId = result.filter.deviceId;
    }

    if (req.user.role === "USER") {
      deviceQuery.authorizedUsers = req.user.userId;
    }

    const devices = await Device.find(deviceQuery)
      .select("deviceId name location powerWatts")
      .lean();

    const deviceMap = new Map(
      devices.map((device) => [device.deviceId, device])
    );

    const groupedTelemetry = new Map();

    for (const record of telemetryRecords) {
      if (!groupedTelemetry.has(record.deviceId)) {
        groupedTelemetry.set(record.deviceId, []);
      }

      groupedTelemetry.get(record.deviceId).push(record);
    }

    const round = (value) => Math.round(value * 10000) / 10000;

    const perDevice = [];
    let totalConsumptionKWh = 0;
    let totalSavedKWh = 0;
    let totalOnHours = 0;
    let totalOffHours = 0;
    let totalValidIntervals = 0;
    let totalExcludedIntervals = 0;
    let configuredDevices = 0;
    let unconfiguredDevices = 0;

    for (const device of devices) {
      const records = groupedTelemetry.get(device.deviceId) || [];

      let onMilliseconds = 0;
      let offMilliseconds = 0;
      let validIntervals = 0;
      let excludedIntervals = 0;

      for (let i = 0; i < records.length - 1; i++) {
        const current = records[i];
        const next = records[i + 1];

        const duration =
          new Date(next.timestamp).getTime() -
          new Date(current.timestamp).getTime();

        if (duration <= 0 || duration > OFFLINE_TIMEOUT) {
          excludedIntervals++;
          continue;
        }

        validIntervals++;

        if (current.led === true) {
          onMilliseconds += duration;
        } else {
          offMilliseconds += duration;
        }
      }

      const onHours = onMilliseconds / 3600000;
      const offHours = offMilliseconds / 3600000;
      const coveredHours = onHours + offHours;

      const configured =
        typeof device.powerWatts === "number" &&
        Number.isFinite(device.powerWatts) &&
        device.powerWatts > 0;

      let consumptionKWh = null;
      let savedKWh = null;
      let continuousConsumptionKWh = null;
      let savingPercentage = null;

      if (configured) {
        configuredDevices++;

        consumptionKWh =
          (device.powerWatts * onHours) / 1000;

        savedKWh =
          (device.powerWatts * offHours) / 1000;

        continuousConsumptionKWh =
          (device.powerWatts * coveredHours) / 1000;

        savingPercentage = coveredHours > 0
          ? (offHours / coveredHours) * 100
          : 0;

        totalConsumptionKWh += consumptionKWh;
        totalSavedKWh += savedKWh;
      } else {
        unconfiguredDevices++;
      }

      totalOnHours += onHours;
      totalOffHours += offHours;
      totalValidIntervals += validIntervals;
      totalExcludedIntervals += excludedIntervals;

      perDevice.push({
        deviceId: device.deviceId,
        name: device.name,
        location: device.location,
        powerWatts: configured ? device.powerWatts : null,
        configured,
        telemetryRecords: records.length,
        validIntervals,
        excludedIntervals,
        onHours: round(onHours),
        offHours: round(offHours),
        coveredHours: round(coveredHours),
        consumptionKWh: consumptionKWh === null
          ? null
          : round(consumptionKWh),
        estimatedSavedKWh: savedKWh === null
          ? null
          : round(savedKWh),
        continuousConsumptionKWh:
          continuousConsumptionKWh === null
            ? null
            : round(continuousConsumptionKWh),
        savingPercentage: savingPercentage === null
          ? null
          : round(savingPercentage)
      });
    }

    const totalCoveredHours = totalOnHours + totalOffHours;

    res.json({
      filters: {
        deviceId: req.query.deviceId || null,
        from: req.query.from || null,
        to: req.query.to || null
      },
      methodology: {
        type: "estimated_from_telemetry",
        maximumIntervalSeconds: OFFLINE_TIMEOUT / 1000,
        description:
          "Each telemetry state applies until the next sample. Intervals longer than the offline timeout are excluded. No time is extrapolated before the first or after the last sample.",
        baseline:
          "Continuous LED operation over valid covered intervals."
      },
      summary: {
        configuredDevices,
        unconfiguredDevices,
        totalConsumptionKWh: round(totalConsumptionKWh),
        estimatedSavedKWh: round(totalSavedKWh),
        continuousConsumptionKWh: round(
          totalConsumptionKWh + totalSavedKWh
        ),
        totalOnHours: round(totalOnHours),
        totalOffHours: round(totalOffHours),
        coveredHours: round(totalCoveredHours),
        validIntervals: totalValidIntervals,
        excludedIntervals: totalExcludedIntervals,
        savingPercentage: totalCoveredHours > 0
          ? round((totalOffHours / totalCoveredHours) * 100)
          : 0
      },
      devices: perDevice
    });
  } catch (error) {
    console.error("Energy statistics error:", error.message);
    res.status(500).json({
      error: "Failed to calculate energy statistics"
    });
  }
});

// Afficher les lampadaires accessibles.
app.get("/api/devices", authenticateToken, async (req, res) => {
  try {
    const filter = req.user.role === "ADMIN"
      ? {}
      : { authorizedUsers: req.user.userId };

    const devices = await Device.find(filter).sort({ createdAt: -1 });
    res.json(devices);
  } catch (error) {
    console.error("Device retrieval error:", error.message);
    res.status(500).json({ error: "Failed to retrieve devices" });
  }
});

// Ajouter un lampadaire : ADMIN uniquement.
app.post(
  "/api/devices",
  authenticateToken,
  requireRole("ADMIN"),
  async (req, res) => {
    try {
      const { deviceId, name, location, source, powerWatts } = req.body;

      if (
        typeof deviceId !== "string" ||
        !deviceId.trim() ||
        typeof name !== "string" ||
        !name.trim() ||
        (location !== undefined && typeof location !== "string") ||
        (powerWatts !== undefined && (typeof powerWatts !== "number" || !Number.isFinite(powerWatts) || powerWatts <= 0)) ||
        !["real", "simulated"].includes(source)
      ) {
        return res.status(400).json({ error: "Invalid device data" });
      }

      const device = await Device.create({
        deviceId: deviceId.trim(),
        name: name.trim(),
        location,
        source,
        powerWatts
      });

      await recordAudit(req, {
        action: "DEVICE_CREATED",
        resourceType: "DEVICE",
        resourceId: device.deviceId,
        details: {
          name: device.name,
          location: device.location,
          source: device.source,
          powerWatts: device.powerWatts
        }
      });

      res.status(201).json({
        message: "Device created successfully",
        device
      });
    } catch (error) {
      console.error("Device creation error:", error.message);

      if (error.code === 11000) {
        return res.status(409).json({
          error: "Device ID already exists"
        });
      }

      res.status(400).json({ error: "Invalid device data" });
    }
  }
);

// Consulter un lampadaire.
app.get(
  "/api/devices/:deviceId",
  authenticateToken,
  async (req, res) => {
    try {
      const device = await Device.findOne({
        deviceId: req.params.deviceId
      });

      if (!device) {
        return res.status(404).json({ error: "Device not found" });
      }

      if (!canAccessDevice(req.user, device)) {
        return res.status(403).json({
          error: "You are not authorized to access this device"
        });
      }

      res.json(device);
    } catch (error) {
      res.status(500).json({ error: "Failed to retrieve device" });
    }
  }
);

// Modifier un lampadaire : ADMIN uniquement.
// Gère aussi le passage manual -> automatic.
app.put(
  "/api/devices/:deviceId",
  authenticateToken,
  requireRole("ADMIN"),
  async (req, res) => {
    try {
      const { name, location, mode, powerWatts } = req.body;
      const updates = {};

      if (powerWatts !== undefined) {
        if (
          powerWatts !== null &&
          (typeof powerWatts !== "number" ||
            !Number.isFinite(powerWatts) ||
            powerWatts <= 0)
        ) {
          return res.status(400).json({ error: "Invalid powerWatts" });
        }

        updates.powerWatts = powerWatts;
      }

      if (name !== undefined) {
        if (typeof name !== "string" || !name.trim()) {
          return res.status(400).json({ error: "Invalid name" });
        }
        updates.name = name.trim();
      }

      if (location !== undefined) {
        if (typeof location !== "string") {
          return res.status(400).json({ error: "Invalid location" });
        }
        updates.location = location.trim();
      }

      if (mode !== undefined) {
        if (!["automatic", "manual"].includes(mode)) {
          return res.status(400).json({ error: "Invalid mode" });
        }
        updates.mode = mode;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: "No valid fields provided"
        });
      }

      // Récupérer l'ancien état avant la modification.
      const previousDevice = await Device.findOne({
        deviceId: req.params.deviceId
      });

      if (!previousDevice) {
        return res.status(404).json({ error: "Device not found" });
      }

      const previousMode = previousDevice.mode;

      const device = await Device.findOneAndUpdate(
        { deviceId: req.params.deviceId },
        { $set: updates },
        { returnDocument: "after", runValidators: true }
      );

      if (!device) {
        return res.status(404).json({ error: "Device not found" });
      }

      // Passage vers le mode manuel :
      // on supprime les commandes automatiques en attente côté backend.
      if (mode === "manual" && previousMode !== "manual") {
        pendingAutomationCommands.delete(device.deviceId);

        console.log(
          `Automatic control stopped: ${device.deviceId} is now in manual mode`
        );
      }

      // Passage manual -> automatic :
      // on utilise uniquement une télémétrie récente.
      if (mode === "automatic" && previousMode !== "automatic") {
        const latestTelemetry = await Telemetry.findOne({
          deviceId: device.deviceId
        })
          .sort({ timestamp: -1 })
          .lean();

        if (isTelemetryFresh(device, latestTelemetry)) {
          // La mesure récente permet d'appliquer immédiatement
          // les horaires, le seuil et l'hystérésis.
          processAutomaticControl(device, latestTelemetry);

          console.log(
            `Automatic control activated: ${device.deviceId}`
          );
        } else {
          console.log(
            `Automatic control activated: ${device.deviceId} - waiting for fresh telemetry`
          );
        }
      }

      await recordAudit(req, {
        action: "DEVICE_UPDATED",
        resourceType: "DEVICE",
        resourceId: device.deviceId,
        details: {
          changedFields: Object.keys(updates),
          previousMode,
          newMode: device.mode,
          name: device.name,
          location: device.location,
          powerWatts: device.powerWatts
        }
      });

      res.json({
        message: "Device updated successfully",
        device
      });
    } catch (error) {
      console.error("Device update error:", error.message);
      res.status(400).json({ error: "Failed to update device" });
    }
  }
);

// Configurer les horaires et paramètres automatiques : ADMIN uniquement.
app.put(
  "/api/devices/:deviceId/automation",
  authenticateToken,
  requireRole("ADMIN"),
  async (req, res) => {
    try {
      const { schedule, automation } = req.body;
      const updates = {};

      if (schedule === undefined && automation === undefined) {
        return res.status(400).json({
          error: "At least schedule or automation must be provided"
        });
      }

      if (
        schedule !== undefined &&
        (schedule === null || typeof schedule !== "object" || Array.isArray(schedule))
      ) {
        return res.status(400).json({ error: "schedule must be an object" });
      }

      if (
        automation !== undefined &&
        (automation === null || typeof automation !== "object" || Array.isArray(automation))
      ) {
        return res.status(400).json({ error: "automation must be an object" });
      }

      const allowedScheduleFields = [
        "enabled",
        "onTime",
        "offTime",
        "timezone"
      ];

      const allowedAutomationFields = [
        "threshold",
        "hysteresis"
      ];

      if (schedule !== undefined) {
        const unknownFields = Object.keys(schedule).filter(
          (key) => !allowedScheduleFields.includes(key)
        );

        if (unknownFields.length > 0) {
          return res.status(400).json({
            error: "Unknown schedule field(s): " + unknownFields.join(", ")
          });
        }

        if (Object.keys(schedule).length === 0) {
          return res.status(400).json({ error: "schedule cannot be empty" });
        }

        if (schedule.enabled !== undefined) {
          if (typeof schedule.enabled !== "boolean") {
            return res.status(400).json({
              error: "schedule.enabled must be true or false"
            });
          }
          updates["schedule.enabled"] = schedule.enabled;
        }

        for (const field of ["onTime", "offTime"]) {
          if (schedule[field] !== undefined) {
            if (
              typeof schedule[field] !== "string" ||
              !/^([01]\d|2[0-3]):[0-5]\d$/.test(schedule[field])
            ) {
              return res.status(400).json({
                error: `schedule.${field} must use HH:mm format`
              });
            }
            updates[`schedule.${field}`] = schedule[field];
          }
        }

        if (schedule.timezone !== undefined) {
          if (
            typeof schedule.timezone !== "string" ||
            !schedule.timezone.trim()
          ) {
            return res.status(400).json({
              error: "schedule.timezone must be a valid timezone"
            });
          }

          try {
            new Intl.DateTimeFormat("en-US", {
              timeZone: schedule.timezone
            });
          } catch {
            return res.status(400).json({ error: "Invalid timezone" });
          }

          updates["schedule.timezone"] = schedule.timezone;
        }
      }

      if (automation !== undefined) {
        const unknownFields = Object.keys(automation).filter(
          (key) => !allowedAutomationFields.includes(key)
        );

        if (unknownFields.length > 0) {
          return res.status(400).json({
            error: "Unknown automation field(s): " + unknownFields.join(", ")
          });
        }

        if (Object.keys(automation).length === 0) {
          return res.status(400).json({ error: "automation cannot be empty" });
        }

        if (automation.threshold !== undefined) {
          if (
            typeof automation.threshold !== "number" ||
            !Number.isFinite(automation.threshold) ||
            automation.threshold < 0 ||
            automation.threshold > 100
          ) {
            return res.status(400).json({
              error: "automation.threshold must be a number between 0 and 100"
            });
          }
          updates["automation.threshold"] = automation.threshold;
        }

        if (automation.hysteresis !== undefined) {
          if (
            typeof automation.hysteresis !== "number" ||
            !Number.isFinite(automation.hysteresis) ||
            automation.hysteresis < 0 ||
            automation.hysteresis > 50
          ) {
            return res.status(400).json({
              error: "automation.hysteresis must be a number between 0 and 50"
            });
          }
          updates["automation.hysteresis"] = automation.hysteresis;
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: "No valid configuration fields provided"
        });
      }

      const device = await Device.findOneAndUpdate(
        { deviceId: req.params.deviceId },
        { $set: updates },
        { returnDocument: "after", runValidators: true }
      );

      if (!device) {
        return res.status(404).json({ error: "Device not found" });
      }

      await recordAudit(req, {
        action: "AUTOMATION_SETTINGS_UPDATED",
        resourceType: "DEVICE",
        resourceId: device.deviceId,
        details: {
          changedFields: Object.keys(updates),
          schedule: device.schedule,
          automation: device.automation
        }
      });

      res.json({
        message: "Automation configuration updated successfully",
        deviceId: device.deviceId,
        schedule: device.schedule,
        automation: device.automation
      });
    } catch (error) {
      console.error("Automation configuration error:", error.message);
      res.status(400).json({
        error: "Failed to update automation configuration"
      });
    }
  }
);

// Attribuer des lampadaires à des utilisateurs : ADMIN uniquement.
app.patch(
  "/api/devices/:deviceId/authorize",
  authenticateToken,
  requireRole("ADMIN"),
  async (req, res) => {
    try {
      const { userIds } = req.body;

      if (
        !Array.isArray(userIds) ||
        userIds.some(
          (id) => typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)
        )
      ) {
        return res.status(400).json({
          error: "userIds must be an array of valid user IDs"
        });
      }

      const uniqueUserIds = [...new Set(userIds)];

      const users = await mongoose.model("User").find({
        _id: { $in: uniqueUserIds },
        role: "USER",
        active: true
      }).select("_id");

      if (users.length !== uniqueUserIds.length) {
        return res.status(400).json({
          error: "One or more users do not exist or are inactive"
        });
      }

      const device = await Device.findOneAndUpdate(
        { deviceId: req.params.deviceId },
        { $set: { authorizedUsers: uniqueUserIds } },
        { returnDocument: "after", runValidators: true }
      );

      if (!device) {
        return res.status(404).json({ error: "Device not found" });
      }

      await recordAudit(req, {
        action: "DEVICE_USERS_ASSIGNED",
        resourceType: "DEVICE",
        resourceId: device.deviceId,
        details: {
          authorizedUserIds: device.authorizedUsers.map((user) =>
            user.toString()
          )
        }
      });

      res.json({
        message: "Device access updated successfully",
        device
      });
    } catch (error) {
      console.error("Device authorization error:", error.message);
      res.status(400).json({
        error: "Failed to update device authorization"
      });
    }
  }
);

// Commander la LED en mode manuel : ADMIN ou USER autorisé.
app.post(
  "/api/devices/:deviceId/command",
  authenticateToken,
  async (req, res) => {
    try {
      const { led } = req.body;
      const { deviceId } = req.params;

      if (typeof led !== "boolean") {
        return res.status(400).json({
          error: "The led field must be true or false"
        });
      }

      const device = await Device.findOne({ deviceId });

      if (!device) {
        return res.status(404).json({ error: "Device not found" });
      }

      if (!canAccessDevice(req.user, device)) {
        return res.status(403).json({
          error: "You are not authorized to control this device"
        });
      }

      if (device.mode !== "manual") {
        return res.status(409).json({
          error: "Switch the device to manual mode before sending a manual LED command"
        });
      }

      if (!mqttClient.connected) {
        return res.status(503).json({
          error: "MQTT broker is not connected"
        });
      }

      // Une commande manuelle remplace toute attente automatique locale.
      pendingAutomationCommands.delete(deviceId);

      const topic = `${MQTT_PREFIX}/${deviceId}/command`;

      const payload = {
        deviceId,
        command: "LED_SET",
        led,
        timestamp: new Date().toISOString()
      };

      mqttClient.publish(
        topic,
        JSON.stringify(payload),
        { qos: 1, retain: false },
        async (error) => {
          if (error) {
            console.error("MQTT command publish error:", error.message);
            return res.status(500).json({
              error: "Failed to publish MQTT command"
            });
          }

          await recordAudit(req, {
            action: "LED_COMMAND_PUBLISHED",
            resourceType: "DEVICE",
            resourceId: device.deviceId,
            details: {
              command: "LED_SET",
              requestedLedState: led,
              topic
            }
          });

          console.log("LED command published:", topic, led);

          res.status(202).json({
            message: "LED command sent. Waiting for ESP32 confirmation.",
            deviceId,
            requestedLedState: led,
            topic
          });
        }
      );
    } catch (error) {
      console.error("LED command error:", error.message);
      res.status(500).json({ error: "Failed to send LED command" });
    }
  }
);

// Supprimer un lampadaire : ADMIN uniquement.
app.delete(
  "/api/devices/:deviceId",
  authenticateToken,
  requireRole("ADMIN"),
  async (req, res) => {
    try {
      const device = await Device.findOneAndDelete({
        deviceId: req.params.deviceId
      });

      if (!device) {
        return res.status(404).json({ error: "Device not found" });
      }

      pendingAutomationCommands.delete(req.params.deviceId);
      await resolveDeviceAlerts(req.params.deviceId);

      await recordAudit(req, {
        action: "DEVICE_DELETED",
        resourceType: "DEVICE",
        resourceId: device.deviceId,
        details: {
          name: device.name,
          location: device.location,
          source: device.source,
          powerWatts: device.powerWatts
        }
      });

      res.json({ message: "Device deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete device" });
    }
  }
);

// Connexion MongoDB.
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected successfully");
  })
  .catch((error) => {
    console.error("MongoDB connection error:", error.message);
  });

// Connexion MQTT.
const mqttClient = mqtt.connect(process.env.MQTT_HOST, {
  username: process.env.MQTT_USERNAME,
  password: process.env.MQTT_PASSWORD,
  reconnectPeriod: 3000
});

// Abonnement aux télémétries.
mqttClient.on("connect", () => {
  console.log("MQTT connected successfully");

  const topic = `${MQTT_PREFIX}/+/telemetry`;

  mqttClient.subscribe(topic, { qos: 1 }, (error) => {
    if (error) {
      console.error("MQTT subscription error:", error.message);
    } else {
      console.log("Subscribed to:", topic);
    }
  });
});

// Réception, validation et enregistrement des mesures.
const telemetryProcessingQueues = new Map();

mqttClient.on("message", (topic, message) => {
  const receivedAt = new Date();

  let payload;

  try {
    payload = JSON.parse(message.toString());
  } catch (error) {
    console.error("Invalid MQTT JSON:", error.message);
    return;
  }

  if (
    !payload ||
    typeof payload.deviceId !== "string" ||
    !payload.deviceId.trim()
  ) {
    console.error("MQTT message rejected: missing deviceId");
    return;
  }

  const deviceId = payload.deviceId;
  const previous = telemetryProcessingQueues.get(deviceId) || Promise.resolve();

  const current = previous
    .catch(() => {})
    .then(() => processTelemetryMessage(topic, payload, receivedAt));

  telemetryProcessingQueues.set(deviceId, current);

  current.then(
    () => {
      if (telemetryProcessingQueues.get(deviceId) === current) {
        telemetryProcessingQueues.delete(deviceId);
      }
    },
    (error) => {
      console.error("MQTT queue error:", error.message);

      if (telemetryProcessingQueues.get(deviceId) === current) {
        telemetryProcessingQueues.delete(deviceId);
      }
    }
  );
});

async function processTelemetryMessage(topic, payload, receivedAt) {
  try {
    if (
      topic !== `${MQTT_PREFIX}/${payload.deviceId}/telemetry` ||
      !["real", "simulated"].includes(payload.source) ||
      typeof payload.luminosity !== "number" ||
      !Number.isFinite(payload.luminosity) ||
      payload.luminosity < 0 ||
      payload.luminosity > 100 ||
      typeof payload.led !== "boolean"
    ) {
      throw new Error("Invalid telemetry payload or topic");
    }

    const receivedTimestamp =
      payload.timestamp == null
        ? receivedAt
        : new Date(payload.timestamp);

    if (!Number.isFinite(receivedTimestamp.getTime())) {
      throw new Error("Invalid telemetry timestamp");
    }

    const timeDifference = receivedTimestamp.getTime() - receivedAt.getTime();

    if (timeDifference > 1000) {
      throw new Error("Future telemetry timestamp rejected");
    }

    if (timeDifference > 0) {
      receivedTimestamp.setTime(receivedAt.getTime());
    }

    const device = await Device.findOne({
      deviceId: payload.deviceId
    });

    if (!device) {
      console.warn("Unknown device:", payload.deviceId);
      return;
    }

    const duplicateTelemetry = await Telemetry.findOne({
      deviceId: payload.deviceId,
      timestamp: receivedTimestamp
    }).lean();

    if (duplicateTelemetry) {
      console.warn("Duplicate telemetry ignored:", payload.deviceId);
      return;
    }

    const latestTelemetry = await Telemetry.findOne({
      deviceId: payload.deviceId
    })
      .sort({ timestamp: -1 })
      .lean();

    const telemetry = new Telemetry({
      deviceId: payload.deviceId,
      timestamp: receivedTimestamp,
      source: payload.source,
      luminosity: payload.luminosity,
      led: payload.led
    });

    await telemetry.save();

    console.log("Telemetry saved to MongoDB:", payload.deviceId);

    const isStale =
      receivedAt.getTime() - receivedTimestamp.getTime() >
      OFFLINE_TIMEOUT;

    if (
      isStale ||
      (latestTelemetry &&
        receivedTimestamp.getTime() <=
          new Date(latestTelemetry.timestamp).getTime())
    ) {
      console.warn(
        "Delayed telemetry stored without updating device state:",
        payload.deviceId
      );
      return;
    }

    const previousTelemetry = latestTelemetry;

    device.led = payload.led;
    device.status = "online";
    device.lastSeen = receivedAt;
    device.source = payload.source;

    await device.save();

    await resolveOfflineAlert(payload.deviceId);

    await processTelemetryAlerts(
      device,
      payload.luminosity,
      previousTelemetry
    );

    const pending = pendingAutomationCommands.get(payload.deviceId);

    if (pending && pending.led === payload.led) {
      pendingAutomationCommands.delete(payload.deviceId);
      console.log("Automatic LED command confirmed:", payload.deviceId);
    }

    console.log("Device status updated: online -", payload.deviceId);

    processAutomaticControl(device, payload);
  } catch (error) {
    console.error("Telemetry processing error:", error.message);
  }
}
setInterval(async () => {
  try {
    const cutoffTime = new Date(Date.now() - OFFLINE_TIMEOUT);

    const devices = await Device.find({
      mode: "automatic",
      status: "online",
      lastSeen: { $gte: cutoffTime }
    });

    for (const device of devices) {
      const latestTelemetry = await Telemetry.findOne({
        deviceId: device.deviceId
      })
        .sort({ timestamp: -1 })
        .lean();

      if (!latestTelemetry || !isTelemetryFresh(device, latestTelemetry)) {
        continue;
      }

      processAutomaticControl(device, latestTelemetry);
    }
  } catch (error) {
    console.error("Automatic schedule check error:", error.message);
  }
}, AUTOMATION_CHECK_INTERVAL);

// Détection des lampadaires hors ligne.
setInterval(async () => {
  try {
    const cutoffTime = new Date(Date.now() - OFFLINE_TIMEOUT);

    const offlineDevices = await Device.find({
      status: "online",
      lastSeen: { $lt: cutoffTime }
    });

    for (const device of offlineDevices) {
      device.status = "offline";
      await device.save();

      await createOfflineAlert(device);

      console.log("Device changed to offline:", device.deviceId);
    }
  } catch (error) {
    console.error("Offline detection error:", error.message);
  }
}, 5000);

// Erreurs MQTT.
mqttClient.on("error", (error) => {
  console.error("MQTT error:", error.message);
});

// Erreurs de requête (JSON invalide, corps trop volumineux) sans détails internes.
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const status = error.status || 500;

  res.status(status).json({
    error: status < 500 ? "Invalid request body" : "Internal server error"
  });
});

// Démarrage du serveur.
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
