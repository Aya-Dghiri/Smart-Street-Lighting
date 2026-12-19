# 06. Diagrammes techniques du systŠme Smart Street Lighting

## 1. Introduction

Cette section pr‚sente les principaux diagrammes techniques du systŠme Smart Street Lighting. Ils permettent de mieux comprendre l'organisation g‚n‚rale de la solution, les ‚changes entre ses diff‚rents composants ainsi que les interactions entre les utilisateurs et le systŠme.

Les diagrammes couvrent quatre aspects essentiels : l'architecture globale, la transmission des donn‚es de t‚l‚m‚trie, l'envoi des commandes de contr“le de l'‚clairage et les fonctionnalit‚s accessibles aux administrateurs et aux utilisateurs.

## 2. Diagramme d'architecture g‚n‚rale

Ce diagramme illustre l'organisation des composants principaux du systŠme et leurs relations. L'ESP32 assure l'acquisition des donn‚es provenant des capteurs et le contr“le de l'‚clairage. Les communications avec le serveur s'effectuent … travers le protocole MQTT. Le backend, d‚velopp‚ avec Node.js et Express, traite les donn‚es, applique les rŠgles de gestion et communique avec MongoDB pour assurer leur conservation.

L'interface React permet aux utilisateurs d'interagir avec le systŠme … travers les API REST s‚curis‚es par JWT.

```mermaid
flowchart TB
    U["Administrateur / Utilisateur"]
    F["Frontend React"]
    API["Backend Node.js / Express"]
    AUTH["Authentification JWT"]
    MQTT["Broker MQTT"]
    ESP["ESP32"]
    SENSOR["Capteur de luminosit‚"]
    LED["Lampe LED"]
    DB[("MongoDB")]

    U --> F
    F <-->|"API REST / HTTPS … configurer"| API
    API --> AUTH
    API <-->|"Publication / Souscription"| MQTT
    MQTT <-->|"Messages MQTT"| ESP
    SENSOR --> ESP
    ESP --> LED
    API <-->|"Lecture / criture"| DB
```

## 3. Diagramme de s‚quence - Transmission de la t‚l‚m‚trie

Ce diagramme d‚crit le processus de transmission des mesures de luminosit‚ et de l'‚tat de la LED. L'ESP32 collecte les informations … partir de ses capteurs, puis pr‚pare un message contenant notamment l'identifiant du dispositif, la luminosit‚ mesur‚e, l'‚tat de la LED, la source des donn‚es et l'horodatage.

Le message est transmis au broker MQTT, auquel le backend est abonn‚. AprŠs r‚ception, le serveur v‚rifie et traite les informations, met … jour l'‚tat du dispositif et enregistre la t‚l‚m‚trie dans MongoDB. Le systŠme peut ‚galement d‚clencher des alertes lorsque certaines conditions sont d‚tect‚es.

```mermaid
sequenceDiagram
    participant ESP as ESP32
    participant MQTT as Broker MQTT
    participant API as Backend Node.js
    participant DB as MongoDB
    participant ALERT as Service d'alertes

    ESP->>ESP: Lire le capteur de luminosit‚
    ESP->>ESP: Pr‚parer les donn‚es de t‚l‚m‚trie
    ESP->>MQTT: Publier sur topic/deviceId/telemetry
    MQTT->>API: Transmettre le message re‡u
    API->>API: V‚rifier et traiter les donn‚es
    API->>DB: Enregistrer la t‚l‚m‚trie
    API->>DB: Mettre … jour l'‚tat du dispositif
    API->>ALERT: Analyser les conditions d'alerte
    ALERT->>DB: Enregistrer ou r‚soudre une alerte
```

## 4. Diagramme de s‚quence - Commande de contr“le de la LED

Ce diagramme pr‚sente le fonctionnement du contr“le manuel de l'‚clairage … distance. L'utilisateur autoris‚ s‚lectionne un dispositif et demande l'allumage ou l'extinction de sa lampe depuis l'interface.

La requˆte est envoy‚e au backend, qui v‚rifie les droits d'accŠs et les paramŠtres de la commande. Si la demande est valide, le serveur publie un message MQTT sur le topic de commande correspondant au dispositif. Le broker transmet ensuite ce message … l'ESP32, qui applique la commande lorsqu'il est connect‚ et op‚rationnel.

La publication MQTT confirme l'acceptation du message par le broker, mais ne constitue pas … elle seule une confirmation physique de l'ex‚cution par la lampe.

```mermaid
sequenceDiagram
    actor User as Utilisateur autoris‚
    participant UI as Frontend React
    participant API as Backend Node.js
    participant MQTT as Broker MQTT
    participant ESP as ESP32
    participant LED as Lampe LED

    User->>UI: Demander ON ou OFF
    UI->>API: Envoyer la commande LED
    API->>API: V‚rifier JWT et autorisations
    API->>API: V‚rifier le mode du dispositif

    alt Commande valide en mode manuel
        API->>MQTT: Publier LED_SET
        MQTT-->>API: Confirmer la publication
        API-->>UI: Confirmer la publication MQTT
        MQTT->>ESP: Transmettre la commande
        ESP->>LED: Appliquer l'‚tat demand‚
    else Commande refus‚e
        API-->>UI: Retourner une erreur
    end
```

## 5. Diagramme de cas d'utilisation - ADMIN et USER

Le systŠme distingue deux r“les principaux : ADMIN et USER. Chaque r“le dispose de permissions adapt‚es … ses responsabilit‚s.

L'administrateur possŠde les droits de gestion globale. Il peut g‚rer les comptes, les dispositifs, les affectations, les paramŠtres d'automatisation et les alertes. Il peut ‚galement consulter les donn‚es de t‚l‚m‚trie, les statistiques et les journaux d'audit.

L'utilisateur dispose uniquement des fonctionnalit‚s autoris‚es pour les dispositifs qui lui sont affect‚s. Il peut consulter les informations correspondantes et effectuer les op‚rations de contr“le permises par le systŠme.

```mermaid
flowchart LR
    ADMIN["ADMIN"]
    USER["USER"]

    subgraph SYSTEM["SystŠme Smart Street Lighting"]
        LOGIN(["S'authentifier"])
        USERS(["G‚rer les utilisateurs"])
        DEVICES(["G‚rer les dispositifs"])
        ASSIGN(["Affecter les dispositifs"])
        CONFIG(["Configurer l'automatisation"])
        ALERTS(["G‚rer les paramŠtres et alertes"])
        AUDIT(["Consulter les journaux d'audit"])
        STATS(["Consulter les statistiques"])
        TELEMETRY(["Consulter la t‚l‚m‚trie"])
        CONTROL(["Contr“ler la LED"])
    end

    ADMIN --> LOGIN
    ADMIN --> USERS
    ADMIN --> DEVICES
    ADMIN --> ASSIGN
    ADMIN --> CONFIG
    ADMIN --> ALERTS
    ADMIN --> AUDIT
    ADMIN --> STATS
    ADMIN --> TELEMETRY
    ADMIN --> CONTROL

    USER --> LOGIN
    USER --> TELEMETRY
    USER --> CONTROL
    USER --> ALERTS
```

## 6. Conclusion

Les diagrammes pr‚sent‚s permettent de visualiser le fonctionnement g‚n‚ral du systŠme Smart Street Lighting et de comprendre les interactions entre ses diff‚rents composants. Ils mettent en ‚vidence le r“le du protocole MQTT dans les ‚changes avec les dispositifs IoT, celui du backend dans le traitement des donn‚es et la gestion des rŠgles m‚tier, ainsi que celui de MongoDB dans la persistance des informations.

Ils constituent ‚galement une base de r‚f‚rence pour l'int‚gration du mat‚riel ESP32 et du frontend React, ainsi que pour les tests fonctionnels de la solution complŠte.