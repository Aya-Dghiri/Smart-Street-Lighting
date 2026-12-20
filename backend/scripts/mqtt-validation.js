

require("dotenv").config();

const mongoose = require("mongoose");
const mqtt = require("mqtt");

const Device = require("../models/Device");
const Telemetry = require("../models/Telemetry");
const Alert = require("../models/Alert");

const OFFLINE_TIMEOUT = 30000;
const deviceId = `mqtt-test-${Date.now()}`;

const topicPrefix = process.env.MQTT_TOPIC_PREFIX;
const topic = `${topicPrefix}/${deviceId}/telemetry`;

let mqttClient;
let testDeviceCreated = false;
let passed = 0;
let failed = 0;

function check(condition, description) {
  if (condition) {
    passed++;
    console.log(`[OK] ${description}`);
  } else {
    failed++;
    console.log(`[ECHEC] ${description}`);
  }
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitUntil(condition, timeout = 8000) {
  const start = Date.now();

  while (Date.now() - start < timeout) {
    if (await condition()) return true;
    await wait(150);
  }

  return false;
}

function publish(payload) {
  return new Promise((resolve, reject) => {
    mqttClient.publish(
      topic,
      JSON.stringify(payload),
      { qos: 1, retain: false },
      error => error ? reject(error) : resolve()
    );
  });
}

function makePayload(timestamp, led = true) {
  return {
    deviceId,
    timestamp: new Date(timestamp).toISOString(),
    source: "simulated",
    luminosity: 70,
    led
  };
}

async function main() {
  if (!process.env.MONGODB_URI ||
      !process.env.MQTT_HOST ||
      !topicPrefix) {
    throw new Error("Configuration MQTT/MongoDB manquante dans .env");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log("MongoDB connect�.");

  await Device.create({
    deviceId,
    name: "MQTT Validation Temporary Device",
    location: "Test technique",
    source: "simulated",
    mode: "manual",
    status: "offline"
  });

  testDeviceCreated = true;
  console.log("Appareil temporaire cr��.");

  mqttClient = mqtt.connect(process.env.MQTT_HOST, {
    username: process.env.MQTT_USERNAME || undefined,
    password: process.env.MQTT_PASSWORD || undefined,
    reconnectPeriod: 0,
    connectTimeout: 10000
  });

  await new Promise((resolve, reject) => {
    mqttClient.once("connect", resolve);
    mqttClient.once("error", reject);
  });

  console.log("Client MQTT connect�.");

  // 1. Mesure valide
  const firstTimestamp = Date.now();

  await publish(makePayload(firstTimestamp, true));

  const firstSaved = await waitUntil(async () => {
    const count = await Telemetry.countDocuments({ deviceId });
    const currentDevice = await Device.findOne({ deviceId }).lean();

    return count === 1 &&
      currentDevice?.status === "online" &&
      currentDevice?.led === true;
  });

  const firstDevice = await Device.findOne({ deviceId }).lean();

  check(
    firstSaved &&
    firstDevice?.status === "online" &&
    firstDevice?.led === true,
    "Mesure valide enregistr�e et �tat actualis�"
  );

  // 2. Doublon
  await publish(makePayload(firstTimestamp, false));
  await wait(800);

  check(
    await Telemetry.countDocuments({ deviceId }) === 1,
    "Doublon ignor�"
  );

  // 3. Date future
  await publish(makePayload(Date.now() + 60000, false));
  await wait(800);

  check(
    await Telemetry.countDocuments({ deviceId }) === 1,
    "Date future rejet�e"
  );

  // 4. Mesure ancienne de plus de 30 secondes
  await publish(makePayload(Date.now() - 60000, false));

  const staleSaved = await waitUntil(async () =>
    await Telemetry.countDocuments({ deviceId }) === 2
  );

  await wait(700);
  const afterStale = await Device.findOne({ deviceId }).lean();


  check(
    staleSaved &&
    afterStale?.status === "online" &&
    afterStale?.led === true,
    "Mesure ancienne conserv�e sans modifier l'�tat"
  );

  // 5. Mesure retard�e, mais encore dans les 30 secondes
  await publish(makePayload(firstTimestamp - 1000, false));

  const delayedSaved = await waitUntil(async () =>
    await Telemetry.countDocuments({ deviceId }) === 3
  );

  await wait(700);
  const afterDelayed = await Device.findOne({ deviceId }).lean();


  check(
    delayedSaved &&
    afterDelayed?.led === true,
    "Mesure retard�e conserv�e sans �craser l'�tat"
  );

  // 6. Deux messages successifs pour le m�me appareil
  const timestampA = Date.now() - 200;
  const timestampB = Date.now() - 100;

  await publish(makePayload(timestampA, false));
  await publish(makePayload(timestampB, true));

  const queueProcessed = await waitUntil(async () => {
    const latest = await Telemetry.findOne({ deviceId })
      .sort({ timestamp: -1 })
      .lean();

    return latest &&
      new Date(latest.timestamp).getTime() === timestampB;
  });

  await wait(700);
  const finalDevice = await Device.findOne({ deviceId }).lean();

  check(
    queueProcessed && finalDevice?.led === true,
    "Messages successifs trait�s dans l'ordre"
  );

  console.log("\n========== RESULTAT MQTT ==========");
  console.log("R�ussis :", passed);
  console.log("�chou�s :", failed);
  console.log("Total :", passed + failed);
}

main()
  .catch(error => {
    failed++;
    console.error("Erreur du test MQTT :", error.message);
  })
  .finally(async () => {
    try {
      if (mqttClient) {
        await new Promise(resolve => mqttClient.end(true, {}, resolve));
      }

      if (testDeviceCreated) {
        await Telemetry.deleteMany({ deviceId });
        await Alert.deleteMany({ deviceId });
        await Device.deleteOne({ deviceId });
        console.log("Donn�es temporaires supprim�es.");
      }
    } catch (cleanupError) {
      console.error("Erreur de nettoyage :", cleanupError.message);
      failed++;
    }

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    console.log(`R�sultat final : ${passed} r�ussis, ${failed} �chou�s.`);
    process.exitCode = failed > 0 ? 1 : 0;
  });
