

# 06. Diagrammes techniques du système Smart Street Lighting

## 1. Introduction

Cette section présente les principaux diagrammes techniques du système Smart Street Lighting. Ils permettent de mieux comprendre l'organisation générale de la solution, les échanges entre ses différents composants, les interactions entre les utilisateurs et le système, ainsi que la structure des données utilisées par le backend.

Les diagrammes couvrent six aspects essentiels : l'architecture globale, la transmission des données de télémétrie, l'envoi des commandes de contrôle de l'éclairage, les cas d'utilisation des différents rôles, la structure des classes du backend et l'organisation des collections MongoDB.

## 2. Diagramme d'architecture générale

Ce diagramme illustre l'organisation des composants principaux du système et leurs relations. L'ESP32 assure l'acquisition des données provenant des capteurs et le contrôle de l'éclairage. Les communications avec le serveur s'effectuent à travers le protocole MQTT. Le backend, développé avec Node.js et Express, traite les données, applique les règles de gestion et communique avec MongoDB pour assurer leur conservation.

L'interface React permet aux utilisateurs d'interagir avec le système à travers les API REST sécurisées par JWT.

```mermaid
flowchart TB
    U["Administrateur / Utilisateur"]
    F["Frontend React"]
    API["Backend Node.js / Express"]
    AUTH["Authentification JWT"]
    MQTT["Broker MQTT"]
    ESP["ESP32"]
    SENSOR["Capteur de luminosité"]
    LED["Lampe LED"]
    DB[("MongoDB")]

    U --> F
    F <-->|"API REST / HTTPS à configurer"| API
    API --> AUTH
    API <-->|"Publication / Souscription"| MQTT
    MQTT <-->|"Messages MQTT"| ESP
    SENSOR --> ESP
    ESP --> LED
    API <-->|"Lecture / Écriture"| DB
```

## 3. Diagramme de séquence - Transmission de la télémétrie

Ce diagramme décrit le processus de transmission des mesures de luminosité et de l'état de la LED. L'ESP32 collecte les informations à partir de ses capteurs, puis prépare un message contenant notamment l'identifiant du dispositif, la luminosité mesurée, l'état de la LED, la source des données et l'horodatage.

Le message est transmis au broker MQTT, auquel le backend est abonné. Après réception, le serveur vérifie et traite les informations, enregistre la télémétrie dans MongoDB et actualise l'état du dispositif lorsque la mesure est valide et suffisamment récente. Le système peut également déclencher ou résoudre des alertes selon les conditions détectées.

```mermaid
sequenceDiagram
    participant ESP as ESP32
    participant MQTT as Broker MQTT
    participant API as Backend Node.js
    participant DB as MongoDB
    participant ALERT as Service d'alertes

    ESP->>ESP: Lire le capteur de luminosité
    ESP->>ESP: Préparer les données de télémétrie
    ESP->>MQTT: Publier sur topic/deviceId/telemetry
    MQTT->>API: Transmettre le message reçu
    API->>API: Vérifier et traiter les données
    API->>DB: Enregistrer la télémétrie
    API->>API: Vérifier la fraîcheur de la mesure
    API->>DB: Actualiser l'état si la mesure est récente
    API->>ALERT: Analyser les conditions d'alerte
    ALERT->>DB: Enregistrer ou résoudre une alerte
```

## 4. Diagramme de séquence - Commande de contrôle de la LED

Ce diagramme présente le fonctionnement du contrôle manuel de l'éclairage à distance. L'utilisateur autorisé sélectionne un dispositif et demande l'allumage ou l'extinction de sa lampe depuis l'interface.

La requête est envoyée au backend, qui vérifie les droits d'accès et les paramètres de la commande. Si la demande est valide, le serveur publie un message MQTT sur le topic de commande correspondant au dispositif. Le broker transmet ensuite ce message à l'ESP32, qui applique la commande lorsqu'il est connecté et opérationnel.

La publication MQTT confirme l'acceptation du message par le broker, mais ne constitue pas à elle seule une confirmation physique de l'exécution par la lampe.

```mermaid
sequenceDiagram
    actor User as Utilisateur autorisé
    participant UI as Frontend React
    participant API as Backend Node.js
    participant MQTT as Broker MQTT
    participant ESP as ESP32
    participant LED as Lampe LED

    User->>UI: Demander ON ou OFF
    UI->>API: Envoyer la commande LED
    API->>API: Vérifier JWT et autorisations
    API->>API: Vérifier le mode du dispositif

    alt Commande valide en mode manuel
        API->>MQTT: Publier LED_SET
        MQTT-->>API: Confirmer la publication
        API-->>UI: Confirmer la publication MQTT
        MQTT->>ESP: Transmettre la commande
        ESP->>LED: Appliquer l'état demandé
    else Commande refusée
        API-->>UI: Retourner une erreur
    end
```

## 5. Diagramme de cas d'utilisation - ADMIN et USER

Le système distingue deux rôles principaux : ADMIN et USER. Chaque rôle dispose de permissions adaptées à ses responsabilités.

L'administrateur possède les droits de gestion globale. Il peut gérer les comptes, les dispositifs, les affectations, les paramètres d'automatisation et les paramètres des alertes. Il peut également consulter les données de télémétrie, les statistiques et les journaux d'audit.

L'utilisateur dispose uniquement des fonctionnalités autorisées pour les dispositifs qui lui sont affectés. Il peut consulter les informations correspondantes, contrôler les dispositifs selon les permissions accordées et effectuer les opérations autorisées sur les alertes associées.

```mermaid
flowchart LR
    ADMIN["ADMIN"]
    USER["USER"]

    subgraph SYSTEM["Système Smart Street Lighting"]
        LOGIN(["S'authentifier"])
        USERS(["Gérer les utilisateurs"])
        DEVICES(["Gérer les dispositifs"])
        ASSIGN(["Affecter les dispositifs"])
        CONFIG(["Configurer l'automatisation"])
        SETTINGS(["Configurer les paramètres des alertes"])
        AUDIT(["Consulter les journaux d'audit"])
        STATS(["Consulter les statistiques"])
        TELEMETRY(["Consulter la télémétrie"])
        CONTROL(["Contrôler la LED"])
        VIEWALERT(["Consulter les alertes autorisées"])
        SIMULATE(["Simuler une panne"])
        ACK(["Prendre en charge ou résoudre une alerte autorisée"])
    end

    ADMIN --> LOGIN
    ADMIN --> USERS
    ADMIN --> DEVICES
    ADMIN --> ASSIGN
    ADMIN --> CONFIG
    ADMIN --> SETTINGS
    ADMIN --> AUDIT
    ADMIN --> STATS
    ADMIN --> TELEMETRY
    ADMIN --> CONTROL
    ADMIN --> VIEWALERT
    ADMIN --> SIMULATE
    ADMIN --> ACK

    USER --> LOGIN
    USER --> TELEMETRY
    USER --> CONTROL
    USER --> VIEWALERT
    USER --> SIMULATE
    USER --> ACK
```

## 6. Diagramme UML de classes

Le diagramme de classes représente les principales entités utilisées dans le backend et leurs relations. Il repose sur les cinq modèles principaux : User, Device, Telemetry, Alert et AuditLog.

La classe User représente les comptes de l'application et leurs rôles. La classe Device décrit les dispositifs d'éclairage, leur configuration et leur état. La classe Telemetry conserve les mesures reçues, tandis que la classe Alert représente les événements nécessitant une attention particulière. Enfin, AuditLog assure la traçabilité des opérations effectuées dans le système.

Les relations entre les classes correspondent à la structure des données réellement utilisée. Un dispositif peut être autorisé pour plusieurs utilisateurs. Les mesures et les alertes sont associées à un dispositif à travers son identifiant. Les journaux d'audit peuvent référencer un utilisateur lorsqu'un acteur est identifié.

```mermaid
classDiagram
    class User {
        +ObjectId _id
        +String name
        +String email
        +String password
        +String role
        +Boolean active
        +Date createdAt
        +Date updatedAt
    }

    class Device {
        +ObjectId _id
        +String deviceId
        +String name
        +String location
        +Number powerWatts
        +Boolean led
        +String mode
        +Object schedule
        +Object automation
        +Object alertSettings
        +String status
        +String source
        +Date lastSeen
        +Date createdAt
        +Date updatedAt
    }

    class Telemetry {
        +ObjectId _id
        +String deviceId
        +Date timestamp
        +String source
        +Number luminosity
        +Boolean led
    }

    class Alert {
        +ObjectId _id
        +String deviceId
        +String type
        +String faultType
        +String source
        +String severity
        +String status
        +Date createdAt
    }

    class AuditLog {
        +ObjectId _id
        +ObjectId actorId
        +String actorEmail
        +String actorRole
        +String action
        +String resourceType
        +String resourceId
        +Object details
        +String outcome
        +String ipAddress
        +String userAgent
        +Date createdAt
    }

    User "0..*" -- "0..*" Device : authorizedUsers
    Device "1" -- "0..*" Telemetry : deviceId
    Device "1" -- "0..*" Alert : deviceId
    User "0..1" -- "0..*" AuditLog : actorId
```

### 6.1. Explication des relations

- **User - Device :** un utilisateur peut être autorisé à accéder à plusieurs dispositifs. Un dispositif peut également être partagé entre plusieurs utilisateurs. Cette association est représentée par le tableau `authorizedUsers` dans le modèle Device.
- **Device - Telemetry :** un dispositif peut produire plusieurs mesures de télémétrie. Chaque mesure est associée à son dispositif par le champ `deviceId`.
- **Device - Alert :** un dispositif peut être associé à plusieurs alertes. Le champ `deviceId` permet d'identifier le dispositif concerné.
- **User - AuditLog :** un utilisateur peut être à l'origine de plusieurs opérations journalisées. Le champ `actorId` identifie l'acteur lorsqu'il est disponible. Certains événements peuvent être enregistrés sans utilisateur directement associé, notamment les événements système.

Ces associations ne correspondent pas toutes à des relations de références Mongoose. Les associations entre Device, Telemetry et Alert reposent principalement sur la valeur de `deviceId`.

## 7. Organisation des collections MongoDB

MongoDB est utilisé comme système de gestion de base de données pour stocker les comptes, les dispositifs, les mesures de télémétrie, les alertes et les journaux d'audit.

Le choix d'une base de données orientée documents permet de conserver les informations sous forme de documents BSON et de représenter certaines configurations sous forme d'objets imbriqués.

Les principaux modèles du backend sont les suivants :

| Modèle | Rôle |
|---|---|
| User | Comptes, rôles et état des utilisateurs |
| Device | Informations et configuration des dispositifs |
| Telemetry | Historique des mesures de luminosité et de l'état LED |
| Alert | Alertes et événements associés aux dispositifs |
| AuditLog | Historique des actions et opérations importantes |

### 7.1. Diagramme des collections et des références

Le diagramme suivant présente les principales collections et les liens logiques entre leurs documents.

```mermaid
flowchart TB
    USERS[("Users")]
    DEVICES[("Devices")]
    TELEMETRY[("Telemetries")]
    ALERTS[("Alerts")]
    AUDIT[("AuditLogs")]

    USERS <-->|"authorizedUsers"| DEVICES
    DEVICES -->|"deviceId"| TELEMETRY
    DEVICES -->|"deviceId"| ALERTS
    USERS -.->|"actorId"| AUDIT
```

Les liens représentés indiquent les associations logiques utilisées par l'application. Ils ne signifient pas que MongoDB applique automatiquement des contraintes de clés étrangères entre toutes les collections.

### 7.2. Indexation des données

Afin d'améliorer les performances des recherches les plus fréquentes, plusieurs index sont définis dans les modèles.

| Collection | Index | Utilité |
|---|---|---|
| Users | `email` unique | Recherche d'un compte et prévention des doublons |
| Devices | `deviceId` unique | Identification rapide d'un dispositif |
| Telemetry | `{ deviceId: 1, timestamp: -1 }` | Consultation de l'historique d'un dispositif par date |
| Telemetry | `timestamp` | Recherche et filtrage temporel |
| Alerts | `{ deviceId: 1, faultType: 1, status: 1 }` | Recherche des alertes par dispositif, type et statut |
| AuditLogs | `{ actorId: 1, createdAt: -1 }` | Consultation des actions par acteur |
| AuditLogs | `{ resourceType: 1, resourceId: 1, createdAt: -1 }` | Recherche des événements liés à une ressource |
| AuditLogs | `{ action: 1, createdAt: -1 }` | Filtrage des événements par type d'action |

Ces index permettent de réduire le coût des recherches fréquentes, notamment pour l'historique de télémétrie, la consultation des alertes et l'analyse des journaux d'audit.

### 7.3. Conservation et traitement des données

Les mesures de télémétrie sont conservées afin de permettre la consultation de l'historique, le suivi de l'évolution de la luminosité et le calcul des statistiques énergétiques.

Les journaux d'audit sont également conservés pour assurer la traçabilité des opérations. Les alertes gardent leur historique de traitement, notamment leurs différents statuts.

Aucun mécanisme de suppression automatique basé sur un index TTL n'est actuellement configuré. Ce choix permet de ne pas supprimer automatiquement les données historiques nécessaires au suivi du système. Une politique de rétention pourra être définie ultérieurement selon les besoins de stockage et les exigences de conservation.

Le calcul des statistiques et des estimations énergétiques repose sur l'exploitation des mesures enregistrées. Pour les estimations énergétiques, seules les périodes entre deux mesures consécutives dont l'intervalle est positif et ne dépasse pas le délai de fraîcheur défini par le backend sont prises en compte. Aucune extrapolation n'est réalisée avant la première mesure ou après la dernière.

## 8. Conclusion

Les diagrammes présentés permettent de visualiser le fonctionnement général du système Smart Street Lighting et de comprendre les interactions entre ses différents composants.

Le diagramme d'architecture décrit l'organisation globale de la solution. Les diagrammes de séquence présentent les échanges de télémétrie et les commandes de contrôle. Le diagramme de cas d'utilisation distingue les responsabilités des administrateurs et des utilisateurs. Le diagramme de classes expose la structure des principales entités du backend, tandis que la partie consacrée à MongoDB présente l'organisation des collections, leurs associations logiques et les mécanismes d'indexation.

L'ensemble constitue une base de référence pour la maintenance du backend, l'intégration du matériel ESP32 et du frontend React, ainsi que les futures évolutions du système.
