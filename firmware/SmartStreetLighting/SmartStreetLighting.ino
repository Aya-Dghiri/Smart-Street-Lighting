/*
  SMART STREET LIGHTING SYSTEM
  Subject 15 - Team A
  Device: lamp-01
  Board: ESP32-WROOM-32

  Physical output: LED GPIO23
  Luminosity: simulated, or LDR on GPIO34 if USE_REAL_SENSOR

  MQTT:
  Prefix: kit-esp32/15/A/teamA
*/

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <time.h>
#include <math.h>
#include "secrets.h"

// =====================================================
// 1. CONFIGURATION
// =====================================================

// MQTT_SERVER is defined in the local secrets.h file.
const uint16_t MQTT_PORT = 1884;

const char* DEVICE_ID = "lamp-01";
const char* MQTT_PREFIX = "kit-esp32/15/A/teamA";

const bool USE_REAL_SENSOR = false;

#define LED_PIN 23
#define LDR_PIN 34
#define LED_ON HIGH
#define LED_OFF LOW

const unsigned long TELEMETRY_INTERVAL = 5000;
const unsigned long MQTT_RECONNECT_INTERVAL = 5000;
const unsigned long WIFI_RECONNECT_INTERVAL = 10000;

// =====================================================
// 2. MQTT TOPICS
// =====================================================

String telemetryTopic;
String commandTopic;
String statusTopic;

// =====================================================
// 3. GLOBAL VARIABLES
// =====================================================

WiFiClient espClient;
PubSubClient mqttClient(espClient);

bool ledState = false;
bool wifiStarted = false;
bool wasWiFiConnected = false;

unsigned long lastWiFiAttempt = 0;
unsigned long lastMqttAttempt = 0;
unsigned long lastTelemetry = 0;
unsigned long lastTimeWarning = 0;

const unsigned long NTP_MIN_VALID_TIME = 1700000000UL;

// =====================================================
// 4. LED CONTROL
// =====================================================

void setLED(bool state) {

  ledState = state;

  digitalWrite(
    LED_PIN,
    ledState ? LED_ON : LED_OFF
  );

  Serial.print("LED state: ");
  Serial.println(ledState ? "ON" : "OFF");
}

// =====================================================
// 5. WIFI MANAGEMENT
// =====================================================

void startWiFi() {

  Serial.print("Starting Wi-Fi connection to: ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  wifiStarted = true;
  lastWiFiAttempt = millis();
}

void maintainWiFi() {

  if (WiFi.status() == WL_CONNECTED) {

    if (!wasWiFiConnected) {

      Serial.println();
      Serial.println("Wi-Fi connected!");

      Serial.print("ESP32 IP: ");
      Serial.println(WiFi.localIP());

      wasWiFiConnected = true;
    }

    return;
  }

  if (wasWiFiConnected) {

    Serial.println("Wi-Fi connection lost.");
    wasWiFiConnected = false;
  }

  if (!wifiStarted) {
    startWiFi();
    return;
  }

  if (
    millis() - lastWiFiAttempt >=
    WIFI_RECONNECT_INTERVAL
  ) {

    Serial.println("Retrying Wi-Fi connection...");

    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    lastWiFiAttempt = millis();
  }
}

// =====================================================
// 6. TIMESTAMP
// =====================================================

bool getTimestamp(char* output, size_t outputSize) {

  time_t now = time(nullptr);

  if (now < NTP_MIN_VALID_TIME) {
    return false;
  }

  struct tm timeInfo;
  gmtime_r(&now, &timeInfo);

  strftime(
    output,
    outputSize,
    "%Y-%m-%dT%H:%M:%SZ",
    &timeInfo
  );

  return true;
}

// =====================================================
// 7. SIMULATED LUMINOSITY
// =====================================================

int readLuminosity() {

  if (USE_REAL_SENSOR) {
    // 0..4095 -> 0..100 %. Higher value = more light
    // (LDR to 3V3, 10 kOhm resistor to GND).
    return map(analogRead(LDR_PIN), 0, 4095, 0, 100);
  }

  const unsigned long cycleDuration = 300000UL;

  float phase =
    (float)(millis() % cycleDuration) /
    (float)cycleDuration;

  float triangle;

  if (phase < 0.5f) {
    triangle = phase * 2.0f;
  } else {
    triangle = (1.0f - phase) * 2.0f;
  }

  int luminosity =
    10 + (int)(triangle * 80.0f);

  return constrain(luminosity, 10, 90);
}

// =====================================================
// 8. MQTT COMMAND CALLBACK
// =====================================================

void mqttCallback(
  char* topic,
  byte* payload,
  unsigned int length
) {

  Serial.println();
  Serial.println("================================");
  Serial.println("MQTT command received:");

  Serial.print("Topic: ");
  Serial.println(topic);

  // Display raw incoming MQTT message
  Serial.print("Raw MQTT payload: ");

  for (unsigned int i = 0; i < length; i++) {
    Serial.print((char)payload[i]);
  }

  Serial.println();

  // Parse JSON
  JsonDocument doc;

  DeserializationError error =
    deserializeJson(doc, payload, length);

  if (error) {

    Serial.print("JSON error: ");
    Serial.println(error.c_str());

    Serial.println("================================");
    return;
  }

  // Check JSON structure
  if (!doc["command"].is<const char*>()) {

    Serial.println("ERROR: Missing or invalid command field.");
    Serial.println("================================");
    return;
  }

  const char* command = doc["command"];

  Serial.print("Parsed command: ");
  Serial.println(command);

  // Process LED command
  if (strcmp(command, "LED_SET") == 0) {

    if (!doc["led"].is<bool>()) {

      Serial.println("Invalid LED command payload.");
      Serial.println("================================");
      return;
    }

    bool requestedState = doc["led"].as<bool>();

    setLED(requestedState);

    Serial.println("LED command executed.");

  } else {

    Serial.print("Unknown command: ");
    Serial.println(command);
  }

  Serial.println("================================");
}

// =====================================================
// 9. MQTT CONNECTION + LAST WILL
// =====================================================

bool connectMQTT() {

  if (mqttClient.connected()) {
    return true;
  }

  if (WiFi.status() != WL_CONNECTED) {
    return false;
  }

  Serial.println();
  Serial.print("Connecting to MQTT broker: ");
  Serial.println(MQTT_SERVER);

  String clientId = "ESP32-";
  clientId += DEVICE_ID;

  const char* offlineMessage =
    "{\"deviceId\":\"lamp-01\",\"status\":\"offline\"}";

  bool connected = mqttClient.connect(
    clientId.c_str(),
    MQTT_USER,
    MQTT_PASSWORD,
    statusTopic.c_str(),
    1,
    true,
    offlineMessage
  );

  if (connected) {

    Serial.println("MQTT connected successfully!");

    const char* onlineMessage =
      "{\"deviceId\":\"lamp-01\",\"status\":\"online\"}";

    mqttClient.publish(
      statusTopic.c_str(),
      onlineMessage,
      true
    );

    bool subscribed = mqttClient.subscribe(
      commandTopic.c_str(),
      1
    );

    if (subscribed) {

      Serial.print("Subscribed to: ");
      Serial.println(commandTopic);

    } else {

      Serial.println("MQTT subscription failed.");
    }

    return true;

  } else {

    Serial.print("MQTT connection failed. State: ");
    Serial.println(mqttClient.state());

    return false;
  }
}

// =====================================================
// 10. TELEMETRY
// =====================================================

void publishTelemetry() {

  if (!mqttClient.connected()) {
    return;
  }

  char timestamp[30];

  if (!getTimestamp(timestamp, sizeof(timestamp))) {

    if (millis() - lastTimeWarning >= 10000) {

      Serial.println(
        "Waiting for NTP time synchronization..."
      );

      lastTimeWarning = millis();
    }

    return;
  }

  int luminosity = readLuminosity();

  JsonDocument doc;

  doc["deviceId"] = DEVICE_ID;
  doc["timestamp"] = timestamp;
  doc["source"] =
    USE_REAL_SENSOR ? "real" : "simulated";

  doc["luminosity"] = luminosity;
  doc["led"] = ledState;

  char buffer[256];

  size_t payloadSize = serializeJson(
    doc,
    buffer,
    sizeof(buffer)
  );

  bool published = mqttClient.publish(
    telemetryTopic.c_str(),
    reinterpret_cast<const uint8_t*>(buffer),
    payloadSize,
    false
  );

  if (published) {

    Serial.println("Telemetry published:");
    Serial.println(buffer);

  } else {

    Serial.println("Telemetry publishing failed.");
  }
}

// =====================================================
// 11. SETUP
// =====================================================

void setup() {

  Serial.begin(115200);

  Serial.println();
  Serial.println("================================");
  Serial.println("SMART STREET LIGHTING SYSTEM");
  Serial.println("Subject 15 - Team A");
  Serial.println("Device: lamp-01");
  Serial.println("================================");

  pinMode(LED_PIN, OUTPUT);
  setLED(false);

  telemetryTopic =
    String(MQTT_PREFIX) +
    "/" + DEVICE_ID +
    "/telemetry";

  commandTopic =
    String(MQTT_PREFIX) +
    "/" + DEVICE_ID +
    "/command";

  statusTopic =
    String(MQTT_PREFIX) +
    "/" + DEVICE_ID +
    "/status";

  Serial.print("Telemetry topic: ");
  Serial.println(telemetryTopic);

  Serial.print("Command topic: ");
  Serial.println(commandTopic);

  Serial.print("Status topic: ");
  Serial.println(statusTopic);

  Serial.println(
    USE_REAL_SENSOR
      ? "Luminosity source: real"
      : "Luminosity source: simulated"
  );

  mqttClient.setServer(
    MQTT_SERVER,
    MQTT_PORT
  );

  mqttClient.setCallback(mqttCallback);
  mqttClient.setBufferSize(512);
  mqttClient.setKeepAlive(30);
  mqttClient.setSocketTimeout(3);

  configTime(
    0,
    0,
    "pool.ntp.org",
    "time.google.com"
  );

  startWiFi();

  lastMqttAttempt =
    millis() - MQTT_RECONNECT_INTERVAL;

  Serial.println("Setup completed.");
}

// =====================================================
// 12. MAIN LOOP
// =====================================================

void loop() {

  maintainWiFi();

  if (
    WiFi.status() == WL_CONNECTED &&
    !mqttClient.connected()
  ) {

    if (
      millis() - lastMqttAttempt >=
      MQTT_RECONNECT_INTERVAL
    ) {

      lastMqttAttempt = millis();
      connectMQTT();
    }
  }

  if (mqttClient.connected()) {
    mqttClient.loop();
  }

  if (
    mqttClient.connected() &&
    millis() - lastTelemetry >= TELEMETRY_INTERVAL
  ) {

    lastTelemetry = millis();
    publishTelemetry();
  }

  delay(10);
}
