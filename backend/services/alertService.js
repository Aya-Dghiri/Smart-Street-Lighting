

const Alert = require("../models/Alert");

async function createAlert({ deviceId, type, severity = "WARNING", message, value = null, threshold = null,   source = "real" }) {
  const existingAlert = await Alert.findOne({
    deviceId,
    type,
    status: { $in: ["ACTIVE", "ACKNOWLEDGED"] }
  });

  if (existingAlert) return existingAlert;

  return Alert.create({ deviceId, type, severity, message, value, threshold, source });
}

async function resolveAlert(deviceId, type) {
  return Alert.findOneAndUpdate(
    { deviceId, type, status: { $in: ["ACTIVE", "ACKNOWLEDGED"] } },
    { $set: { status: "RESOLVED", resolvedAt: new Date() } },
    { returnDocument: "after" }
  );
}

async function checkLowLuminosity(device, luminosity) {
  const settings = device.alertSettings?.lowLuminosity;

  if (!settings || !settings.enabled) {
    await resolveAlert(device.deviceId, "LOW_LUMINOSITY");
    return;
  }

  const threshold = settings.threshold ?? 15;

  if (luminosity < threshold) {
    await createAlert({
      deviceId: device.deviceId,
      source: device.source,
      type: "LOW_LUMINOSITY",
      severity: "WARNING",
      message: `Low luminosity detected: ${luminosity}%`,
      value: luminosity,
      threshold
    });
  } else {
    await resolveAlert(device.deviceId, "LOW_LUMINOSITY");
  }
}

async function checkAnomaly(device, luminosity, previousTelemetry) {
  if (!device.alertSettings?.anomaly?.enabled || !previousTelemetry) return;

  const difference = Math.abs(luminosity - previousTelemetry.luminosity);
  const anomalyThreshold = 50;

  if (difference > anomalyThreshold) {
    await createAlert({
      deviceId: device.deviceId,
      source: device.source,
      type: "ANOMALY",
      severity: "WARNING",
      message: `Abnormal luminosity variation detected: ${difference.toFixed(1)} points`,
      value: luminosity,
      threshold: anomalyThreshold
    });
  }
}

async function processTelemetryAlerts(device, luminosity, previousTelemetry) {
  await checkLowLuminosity(device, luminosity);
  await checkAnomaly(device, luminosity, previousTelemetry);
}

async function createOfflineAlert(device) {
  return createAlert({
    deviceId: device.deviceId,
    source: device.source,
    type: "DEVICE_OFFLINE",
    severity: "CRITICAL",
    message: `Streetlight ${device.deviceId} is offline`
  });
}

async function resolveOfflineAlert(deviceId) {
  return resolveAlert(deviceId, "DEVICE_OFFLINE");
}

async function resolveDeviceAlerts(deviceId) {
  await Alert.updateMany(
    { deviceId, status: { $in: ["ACTIVE", "ACKNOWLEDGED"] } },
    { $set: { status: "RESOLVED", resolvedAt: new Date() } }
  );
}

module.exports = {
  processTelemetryAlerts,
  createOfflineAlert,
  resolveOfflineAlert,
  resolveDeviceAlerts
};
