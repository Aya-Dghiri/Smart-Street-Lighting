# Smart Street Lighting — Projet IoT

**Sujet 15 · Équipe A · FST Tanger**

Système IoT d’éclairage public intelligent permettant de surveiller la luminosité, de commander les lampadaires à distance, d’automatiser l’éclairage et de visualiser la télémétrie sur un tableau de bord web.

## Présentation du projet

Le système associe un ESP32, la communication MQTT, une API REST Node.js, le stockage MongoDB et une application web React.

Il prend en charge la télémétrie simulée et réelle, la commande de la LED à distance, l’authentification, la surveillance, les alertes et l’analyse de l’énergie.

## Fonctionnalités principales

- Commande d’un lampadaire par ESP32 avec une LED physique.
- Mesure de la luminosité par LDR, avec mode de télémétrie simulée.
- Communication MQTT avec Mosquitto.
- Traitement et stockage de la télémétrie dans MongoDB.
- API REST développée avec Node.js et Express.
- Tableau de bord React pour la surveillance et la gestion.
- Authentification JWT et contrôle d’accès par rôles ADMIN / USER.
- Hachage des mots de passe avec bcrypt.
- Suivi de l’état des équipements et prise en charge du Last Will and Testament (LWT) MQTT.
- Plages horaires d’éclairage automatique et seuils de luminosité configurables.
- Gestion des alertes et journal d’audit.
- Statistiques de télémétrie et analyse de l’énergie.
- Collection Postman pour tester l’API.

La télémétrie simulée est identifiée par `source: "simulated"`. Les mesures d’un capteur réel utilisent `source: "real"`.

## Technologies utilisées

| Couche | Technologies |
|---|---|
| Embarqué / IoT | ESP32, Arduino, C++ |
| Messagerie | MQTT, Mosquitto |
| Backend | Node.js, Express |
| Base de données | MongoDB, Mongoose |
| Frontend | React, Vite, JavaScript |
| Authentification | JWT, bcryptjs |
| Tests de l’API | Postman |
| Gestion de versions | Git, GitHub |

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
```
## Démarrage

### 1. Cloner le dépôt

```bash
git clone https://github.com/Aya-Dghiri/Smart-Street-Lighting.git
cd Smart-Street-Lighting
```

### Prérequis

Node.js (version 22 ou ultérieure recommandée), MongoDB et Mosquitto en écoute sur le port 1884 avec authentification par mot de passe (comptes `backend_client` et `esp32_client`).

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Modifiez `.env` (MongoDB, mot de passe MQTT, `JWT_SECRET`, compte administrateur dont le mot de passe doit contenir au moins 12 caractères), puis :

```bash
node scripts/seedAdmin.js
npm start
```

L’API est disponible à l’adresse `http://localhost:3000/api`.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

L’application est disponible à l’adresse `http://localhost:5173`.

### 4. Firmware ESP32

Emplacement du firmware : `firmware/SmartStreetLighting/`. Consultez son `README.md` pour créer `secrets.h` et téléverser le programme.

## Tests de l’API

Collection Postman : `postman/collections/Smart Street Lighting - Sujet 15 - Team A/`

## Documentation

La documentation technique se trouve dans le dossier `documentation/` :

- `01_Backend_Architecture.md`
- `02_API_REST.md`
- `03_MQTT_MongoDB.md`
- `04_Security_Alerts_Audit.md`
- `05_Tests_Backend.md`
- `06_Diagrammes_Techniques.md`

## Sécurité

- Ne jamais versionner `.env`, les secrets du firmware, les mots de passe ou les jetons d’accès.
- Utiliser `.env.example` pour documenter les variables d’environnement requises.
- Conserver les identifiants des équipements dans des fichiers locaux ignorés par Git.
- L’authentification repose sur JWT et le hachage des mots de passe avec bcrypt.

## Dépôt

GitHub: https://github.com/Aya-Dghiri/Smart-Street-Lighting

**Projet :** Sujet 15 — Smart Street Lighting
**Équipe :** Équipe A
**Établissement :** FST Tanger
