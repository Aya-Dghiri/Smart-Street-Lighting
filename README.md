# Smart Street Lighting — IoT Project

**Subject 15 · Team A · FST Tanger**

An IoT-based smart street lighting system designed to monitor luminosity, control street lamps remotely, automate lighting, and visualize telemetry through a web dashboard.

## Project Overview

The system combines an ESP32 device, MQTT communication, a Node.js REST API, MongoDB storage, and a React web application.

It supports simulated and real sensor telemetry, remote LED control, authentication, monitoring, alerts, and energy-related analytics.

## Main Features

- ESP32-based street lamp control with a physical LED.
- LDR luminosity monitoring with simulated telemetry support.
- MQTT communication using Mosquitto.
- Telemetry processing and storage in MongoDB.
- REST API built with Node.js and Express.
- React dashboard for monitoring and management.
- JWT authentication and ADMIN / USER role-based access.
- Password hashing with bcrypt.
- Device status monitoring and MQTT Last Will and Testament (LWT) support.
- Configurable automatic lighting schedules and luminosity thresholds.
- Alert management and audit logging.
- Telemetry statistics and energy-related analytics.
- Postman collection for API testing.

Simulated telemetry is identified by `source: "simulated"`. Real sensor telemetry uses `source: "real"`.

## Technology Stack

| Layer | Technologies |
|---|---|
| Embedded / IoT | ESP32, Arduino, C++ |
| Messaging | MQTT, Mosquitto |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Frontend | React, Vite, JavaScript |
| Authentication | JWT, bcryptjs |
| API testing | Postman |
| Version control | Git, GitHub |

## Architecture

```text
+----------------------+
|     ESP32 Device     |
|   LDR / Physical LED |
+----------+-----------+
           |
           | MQTT
           v
+----------------------+
|   Mosquitto Broker   |
+----------+-----------+
           |
           | MQTT
           v
+----------------------+
|   Node.js Backend    |
|   Express REST API   |
+----------+-----------+
           |
           v
+----------------------+
|       MongoDB        |
+----------------------+

           ^
           | REST API
           |
+----------------------+
|    React Frontend    |
|  Dashboard / Admin   |
+----------------------+
## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Aya-Dghiri/Smart-Street-Lighting.git
cd Smart-Street-Lighting
```

### 2. Backend

```bash
cd backend
npm install
node server.js
```

Create a local `.env` file based on `.env.example` and configure MongoDB and MQTT.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

### 4. ESP32 Firmware

Firmware location: `firmware/SmartStreetLighting/`

Configure Wi-Fi and MQTT credentials locally before uploading the firmware.

## API Testing

Postman collection: `postman/collections/Smart Street Lighting - Sujet 15 - Team A/`

## Documentation

Technical documentation is available in the `documentation/` directory:

- `01_Backend_Architecture.md`
- `02_API_REST.md`
- `03_MQTT_MongoDB.md`
- `04_Security_Alerts_Audit.md`
- `05_Tests_Backend.md`
- `06_Diagrammes_Techniques.md`

## Security

- Never commit `.env`, firmware secrets, passwords, or access tokens.
- Use `.env.example` to document required environment variables.
- Keep device credentials in ignored local files.
- Authentication uses JWT and bcrypt password hashing.

## Repository

GitHub: https://github.com/Aya-Dghiri/Smart-Street-Lighting

**Project:** Subject 15 — Smart Street Lighting
**Team:** Team A
**Institution:** FST Tanger
