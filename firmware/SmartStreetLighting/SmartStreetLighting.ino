
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <math.h>
#include "secrets.h"

// Device configuration
#define DEVICE_ID "lamp-01"
#define LED_PIN 2

const char* MQTT_SERVER = "192.168.100.183";
const int MQTT_PORT = 1884;

const char* TOPIC_PREFIX = "kit-esp32/15/A/teamA";

char telemetryTopic[128];
char commandTopic[128];

WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

bool ledState = false;

unsigned long lastTelemetry = 0;
unsigned long lastMqttAttempt = 0;

const unsigned long TELEMETRY_INTERVAL = 5000;
const unsigned long MQTT_RECONNECT_INTERVAL = 5000;

// Simulated luminosity: smooth day/night cycle
float getSimulatedLuminosity() {
  const unsigned long cycleDuration = 600000UL; // 10 minutes

  float phase = (millis() % cycleDuration) /
                (float)cycleDuration;

  float wave = (1.0f - cosf(2.0f * PI * phase)) / 2.0f;

  return 5.0f + wave * 90.0f;
}

// Receive LED commands from the backend
void mqttCallback(char* topic, byte* payload, unsigned int length) {
  if (String(topic) != String(commandTopic)) {
    return;
  }

  StaticJsonDocument<256> doc;

  DeserializationError error =
      deserializeJson(doc, payload, length);

  if (error) {
    Serial.println("Invalid MQTT command JSON");
    return;
  }

  const char* command = doc["command"] | "";

  if (strcmp(command, "LED_SET") == 0 &&
      doc["led"].is<bool>()) {

    ledState = doc["led"].as<bool>();

    digitalWrite(LED_PIN, ledState ? HIGH : LOW);

    Serial.print("LED command applied: ");
    Serial.println(ledState ? "ON" : "OFF");
  }
}

// Connect to Wi-Fi
void connectWiFi() {
  Serial.print("Connecting to Wi-Fi");

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.println("Wi-Fi connected");

  Serial.print("ESP32 IP: ");
  Serial.println(WiFi.localIP());
}

// Connect and subscribe to MQTT
void reconnectMQTT() {
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  if (mqttClient.connected()) {
    return;
  }

  if (millis() - lastMqttAttempt < MQTT_RECONNECT_INTERVAL) {
    return;
  }

  lastMqttAttempt = millis();

  Serial.print("Connecting to MQTT...");

  String clientId = "ESP32-" + String(DEVICE_ID);

  if (mqttClient.connect(
        clientId.c_str(),
        MQTT_USERNAME,
        MQTT_PASSWORD)) {

    Serial.println(" connected");

    mqttClient.subscribe(commandTopic, 1);

    Serial.print("Subscribed to: ");
    Serial.println(commandTopic);

  } else {
    Serial.print(" failed, state=");
    Serial.println(mqttClient.state());
  }
}

// Publish simulated luminosity and LED state
void publishTelemetry() {
  if (!mqttClient.connected()) {
    return;
  }

  float luminosity = getSimulatedLuminosity();

  char payload[192];

  snprintf(
    payload,
    sizeof(payload),
    "{\"deviceId\":\"%s\",\"source\":\"simulated\","
    "\"luminosity\":%.2f,\"led\":%s}",
    DEVICE_ID,
    luminosity,
    ledState ? "true" : "false"
  );

  bool published = mqttClient.publish(
    telemetryTopic,
    payload,
    false
  );

  if (published) {
    Serial.print("Telemetry: ");
    Serial.println(payload);
  } else {
    Serial.println("Telemetry publication failed");
  }
}

void setup() {
  Serial.begin(115200);

  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  snprintf(
    telemetryTopic,
    sizeof(telemetryTopic),
    "%s/%s/telemetry",
    TOPIC_PREFIX,
    DEVICE_ID
  );

  snprintf(
    commandTopic,
    sizeof(commandTopic),
    "%s/%s/command",
    TOPIC_PREFIX,
    DEVICE_ID
  );

  mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);
  mqttClient.setBufferSize(512);

  connectWiFi();

  Serial.println("Smart Street Lighting firmware ready");
  Serial.println("Luminosity source: SIMULATED");
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.reconnect();
  }

  reconnectMQTT();

  if (mqttClient.connected()) {
    mqttClient.loop();

    if (millis() - lastTelemetry >= TELEMETRY_INTERVAL) {
      lastTelemetry = millis();
      publishTelemetry();
    }
  }
}