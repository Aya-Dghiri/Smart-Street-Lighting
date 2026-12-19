
# 01 - Architecture technique du Backend

## 1. Pr‚sentation

Le projet **Smart Street Lighting System** vise … d‚velopper un systŠme intelligent de gestion de l'‚clairage public. Il permet de superviser les lampadaires, de consulter les donn‚es de t‚l‚m‚trie, de contr“ler les LED … distance et d'automatiser leur fonctionnement selon la luminosit‚ et une programmation horaire.

Cette partie pr‚sente l'architecture logicielle du backend, d‚velopp‚ avec Node.js et Express.

## 2. Technologies utilis‚es

| Technologie | R“le |
|---|---|
| Node.js | Environnement d'ex‚cution JavaScript |
| Express.js | D‚veloppement des API REST |
| MongoDB | Stockage des donn‚es |
| Mongoose | Mod‚lisation et accŠs … MongoDB |
| MQTT | Communication avec les appareils IoT |
| JSON Web Token (JWT) | Authentification |
| bcryptjs | Hachage des mots de passe |
| dotenv | Gestion des variables d'environnement |

## 3. Architecture g‚n‚rale

Le backend constitue l'interm‚diaire entre l'interface utilisateur, le broker MQTT et la base de donn‚es.

Les principaux ‚changes sont les suivants :

- React communique avec le backend … travers des requˆtes HTTP.
- Le backend v‚rifie l'identit‚ de l'utilisateur et ses autorisations.
- Le backend ‚change des messages avec les appareils via MQTT.
- Les donn‚es re‡ues sont trait‚es et enregistr‚es dans MongoDB.
- Le backend expose les informations n‚cessaires … l'interface.

### Sch‚ma logique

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

**tat de validation :** le backend, la connexion MongoDB et la communication avec le broker MQTT ont ‚t‚ impl‚ment‚s et test‚s. La validation complŠte avec le mat‚riel ESP32 reste … effectuer.

## 4. Organisation du backend

Le code est organis‚ selon les responsabilit‚s suivantes :

- `server.js` : initialisation du serveur Express, connexion aux services, routes principales et logique de gestion.
- `models/` : modŠles MongoDB.
- `routes/` : routes de l'API REST.
- `middleware/` : middleware d'authentification et de contr“le d'accŠs.
- `services/` : services m‚tier, notamment les alertes et l'audit.
- `scripts/` : scripts d'initialisation et de tests.

## 5. ModŠles de donn‚es

Le backend utilise principalement les modŠles suivants :

| ModŠle | Description |
|---|---|
| User | Comptes utilisateurs, r“les et ‚tat du compte |
| Device | Informations, configuration et ‚tat des lampadaires |
| Telemetry | Mesures de luminosit‚, ‚tat LED, date et source |
| Alert | Alertes g‚n‚r‚es par le systŠme |
| AuditLog | Historique des actions importantes |

Les donn‚es sont stock‚es dans MongoDB … travers Mongoose.

## 6. Fonctionnalit‚s principales

### 6.1 Gestion des utilisateurs

Le systŠme distingue deux r“les :

- ADMIN : gestion des utilisateurs, appareils, configurations et supervision globale.
- USER : accŠs limit‚ aux appareils qui lui sont autoris‚s.

### 6.2 Gestion des appareils

Le backend permet de cr‚er, consulter, modifier, supprimer et autoriser des appareils.

Chaque appareil possŠde notamment un identifiant, un nom, une localisation, un mode de fonctionnement, un ‚tat de connexion et des paramŠtres d'automatisation.

### 6.3 R‚ception des donn‚es

Les messages de t‚l‚m‚trie re‡us par MQTT sont trait‚s par le backend puis enregistr‚s dans MongoDB.

Les informations comprennent notamment :

- L'identifiant de l'appareil.
- La luminosit‚ mesur‚e.
- L'‚tat de la LED.
- La date de mesure.
- La source des donn‚es (r‚elle ou simul‚e).

### 6.4 Automatisation

Le backend intŠgre une logique de commande automatique bas‚e sur :

- Un seuil de luminosit‚ configurable.
- Une hyst‚r‚sis pour limiter les changements r‚p‚titifs d'‚tat.
- Une programmation horaire.
- La fraŒcheur des donn‚es re‡ues.

Le mode manuel permet ‚galement de demander une commande de LED … distance.

### 6.5 Supervision et alertes

Le systŠme gŠre notamment :

- Les appareils hors ligne.
- Les faibles niveaux de luminosit‚.
- Les variations anormales de luminosit‚.
- Les d‚fauts simul‚s des appareils.

### 6.6 nergie

Une API estime la consommation ‚lectrique et les ‚conomies potentielles … partir de la puissance configur‚e de chaque lampe et des intervalles de t‚l‚m‚trie disponibles.

Les calculs d‚finitifs n‚cessitent de renseigner la puissance r‚elle des lampes et de disposer de mesures suffisamment repr‚sentatives.

## 7. S‚curit‚

Plusieurs m‚canismes sont int‚gr‚s :

- Authentification avec JWT.
- Hachage des mots de passe avec bcryptjs.
- Contr“le des r“les ADMIN et USER.
- V‚rification des autorisations sur les appareils.
- Configuration des secrets dans un fichier `.env` local.
- Exclusion des fichiers sensibles du d‚p“t Git.

## 8. tat d'avancement

A la date du 19 d‚cembre 2026 :

- Backend Node.js / Express impl‚ment‚.
- Connexion MongoDB v‚rifi‚e.
- Communication MQTT c“t‚ backend v‚rifi‚e.
- Authentification et gestion des r“les impl‚ment‚es.
- Gestion des appareils et de leurs autorisations impl‚ment‚e.
- T‚l‚m‚trie et statistiques impl‚ment‚es.
- Automatisation et programmation horaire impl‚ment‚es.
- Alertes et journal d'audit test‚s.
- API d'estimation ‚nerg‚tique impl‚ment‚e.
- Tests automatis‚s du backend : 16 r‚ussis, 0 ‚chec.

**Travaux restant … effectuer :** int‚gration avec le firmware ESP32 r‚el, validation ‚lectronique, tests physiques de bout en bout et int‚gration avec le frontend React.

---

*Document technique - Smart Street Lighting System*
