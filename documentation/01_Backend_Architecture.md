
# 01 - Architecture technique du Backend

## 1. Présentation

Le projet **Smart Street Lighting System** vise à développer un système intelligent de gestion de l'éclairage public. Il permet de superviser les lampadaires, de consulter les données de télémétrie, de contrôler les LED à distance et d'automatiser leur fonctionnement selon la luminosité et une programmation horaire.

Cette partie présente l'architecture logicielle du backend, développé avec Node.js et Express.

## 2. Technologies utilisées

| Technologie | Rôle |
|---|---|
| Node.js | Environnement d'exécution JavaScript |
| Express.js | Développement des API REST |
| MongoDB | Stockage des données |
| Mongoose | Modélisation et accès à MongoDB |
| MQTT | Communication avec les appareils IoT |
| JSON Web Token (JWT) | Authentification |
| bcryptjs | Hachage des mots de passe |
| dotenv | Gestion des variables d'environnement |

## 3. Architecture générale

Le backend constitue l'intermédiaire entre l'interface utilisateur, le broker MQTT et la base de données.

Les principaux échanges sont les suivants :

- React communique avec le backend à travers des requêtes HTTP.
- Le backend vérifie l'identité de l'utilisateur et ses autorisations.
- Le backend échange des messages avec les appareils via MQTT.
- Les données reçues sont traitées et enregistrées dans MongoDB.
- Le backend expose les informations nécessaires à l'interface.

### Schéma logique

```text
       Interface React
              |
          HTTP / JSON
              |
       Backend Express
          /       \
         /         \
      MQTT        MongoDB
       |             |
  Broker MQTT    Collections
       |
    ESP32
       |
  Capteur LDR
   et LED
```

**État de validation :** le backend, la connexion MongoDB et la communication avec le broker MQTT ont été implémentés et testés. La validation complète avec le matériel ESP32 reste à effectuer.

## 4. Organisation du backend

Le code est organisé selon les responsabilités suivantes :

- `server.js` : initialisation du serveur Express, connexion aux services, routes principales et logique de gestion.
- `models/` : modèles MongoDB.
- `routes/` : routes de l'API REST.
- `middleware/` : middleware d'authentification et de contrôle d'accès.
- `services/` : services métier, notamment les alertes et l'audit.
- `scripts/` : scripts d'initialisation et de tests.

## 5. Modèles de données

Le backend utilise principalement les modèles suivants :

| Modèle | Description |
|---|---|
| User | Comptes utilisateurs, rôles et état du compte |
| Device | Informations, configuration et état des lampadaires |
| Telemetry | Mesures de luminosité, état LED, date et source |
| Alert | Alertes générées par le système |
| AuditLog | Historique des actions importantes |

Les données sont stockées dans MongoDB à travers Mongoose.

## 6. Fonctionnalités principales

### 6.1 Gestion des utilisateurs

Le système distingue deux rôles :

- ADMIN : gestion des utilisateurs, appareils, configurations et supervision globale.
- USER : accès limité aux appareils qui lui sont autorisés.

### 6.2 Gestion des appareils

Le backend permet de créer, consulter, modifier, supprimer et autoriser des appareils.

Chaque appareil possède notamment un identifiant, un nom, une localisation, un mode de fonctionnement, un état de connexion et des paramètres d'automatisation.

### 6.3 Réception des données

Les messages de télémétrie reçus par MQTT sont traités par le backend puis enregistrés dans MongoDB.

Les informations comprennent notamment :

- L'identifiant de l'appareil.
- La luminosité mesurée.
- L'état de la LED.
- La date de mesure.
- La source des données (réelle ou simulée).

### 6.4 Automatisation

Le backend intègre une logique de commande automatique basée sur :

- Un seuil de luminosité configurable.
- Une hystérésis pour limiter les changements répétitifs d'état.
- Une programmation horaire.
- La fraîcheur des données reçues.

Le mode manuel permet également de demander une commande de LED à distance.

### 6.5 Supervision et alertes

Le système gère notamment :

- Les appareils hors ligne.
- Les faibles niveaux de luminosité.
- Les variations anormales de luminosité.
- Les défauts simulés des appareils.

### 6.6 Énergie

Une API estime la consommation électrique et les économies potentielles à partir de la puissance configurée de chaque lampe et des intervalles de télémétrie disponibles.

Les calculs définitifs nécessitent de renseigner la puissance réelle des lampes et de disposer de mesures suffisamment représentatives.

## 7. Sécurité

Plusieurs mécanismes sont intégrés :

- Authentification avec JWT.
- Hachage des mots de passe avec bcryptjs.
- Contrôle des rôles ADMIN et USER.
- Vérification des autorisations sur les appareils.
- Configuration des secrets dans un fichier `.env` local.
- Exclusion des fichiers sensibles du dépôt Git.

## 8. État d'avancement

A la date du 19 décembre 2026 :

- Backend Node.js / Express implémenté.
- Connexion MongoDB vérifiée.
- Communication MQTT côté backend vérifiée.
- Authentification et gestion des rôles implémentées.
- Gestion des appareils et de leurs autorisations implémentée.
- Télémétrie et statistiques implémentées.
- Automatisation et programmation horaire implémentées.
- Alertes et journal d'audit testés.
- API d'estimation énergétique implémentée.
- Tests automatisés du backend : 16 réussis, 0 échec.

**Mise à jour après intégration :** selon les vérifications de l'équipe, le frontend React est intégré et compile, et la commande manuelle ainsi que l'automatisation horaire de la LED physique sont validées avec l'ESP32.

**Travaux restant à valider :** mesures du capteur LDR réel.

---

*Document technique - Smart Street Lighting System*
