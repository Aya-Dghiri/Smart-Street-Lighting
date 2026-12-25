# Firmware ESP32 — Smart Street Lighting

## Matériel

- ESP32-WROOM-32 (carte Arduino : **ESP32 Dev Module**)
- LED sur GPIO23 avec résistance de 220 Ω
- LDR sur GPIO34 avec résistance de 10 kΩ (LDR vers 3V3, résistance vers GND), seulement si `USE_REAL_SENSOR = true`

## Bibliothèques Arduino

- `PubSubClient`
- `ArduinoJson` (version 7)

## Configuration

1. Exécuter `firmware/create-secrets.ps1`, ou copier `secrets.h.example` vers `secrets.h` et le compléter.
2. `MQTT_SERVER` est l'adresse IP du PC qui exécute Mosquitto (pas `127.0.0.1`). Le port est 1884.
3. Le compte `esp32_client` doit exister dans Mosquitto.
4. Téléverser `SmartStreetLighting.ino`, puis ouvrir le moniteur série à 115200 bauds.

## Topics

- `kit-esp32/15/A/teamA/lamp-01/telemetry`
- `kit-esp32/15/A/teamA/lamp-01/command`
- `kit-esp32/15/A/teamA/lamp-01/status` (état de connexion et LWT)

Par défaut `USE_REAL_SENSOR = false` : la luminosité est simulée et envoyée avec `source: "simulated"`.
