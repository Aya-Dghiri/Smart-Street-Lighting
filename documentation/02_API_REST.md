
# 02 - Documentation des API REST

## 1. Présentation générale

Le backend du système Smart Street Lighting expose une API REST qui assure la communication entre l'interface utilisateur et les différents services de l'application. Elle permet notamment de gérer les lampadaires, de consulter les mesures collectées, de transmettre des commandes, de configurer les paramètres d'automatisation et de suivre les alertes générées par le système.

Les échanges entre le client et le serveur utilisent le format JSON. Les requêtes sont traitées par une application Node.js développée avec Express, tandis que MongoDB assure la persistance des données.

Les routes principales sont organisées par fonctionnalité et regroupées sous le préfixe `/api`.

**Adresse locale du serveur :**

```text
http://localhost:3000
```

## 2. Principes d'authentification et d'autorisation

L'accès aux fonctionnalités protégées repose sur un mécanisme d'authentification utilisant les JSON Web Tokens (JWT).

Lorsqu'un utilisateur fournit des identifiants valides à l'endpoint de connexion, le serveur vérifie son mot de passe à l'aide de bcrypt, puis génère un token JWT dont la durée de validité est de deux heures.

Pour accéder aux routes protégées, le client doit transmettre ce token dans l'en-tête HTTP `Authorization` :

```http
Authorization: Bearer VOTRE_TOKEN_JWT
```

A chaque requête protégée, le middleware d'authentification vérifie la validité du token et contrôle également que le compte correspondant existe toujours et reste actif.

Le système distingue deux rôles :

- **ADMIN :** dispose des droits d'administration sur les utilisateurs, les appareils, les paramètres, les alertes et les journaux d'audit.
- **USER :** accède uniquement aux lampadaires qui lui ont été attribués et aux fonctionnalités autorisées sur ces appareils.

Une requête non authentifiée ou accompagnée d'un token invalide est refusée. Un utilisateur qui ne possède pas les permissions nécessaires reçoit une réponse d'accès interdit.

## 3. API d'authentification

Les routes d'authentification sont regroupées sous `/api/auth`.

### 3.1 Connexion

| Élément | Description |
|---|---|
| Méthode | POST |
| Endpoint | `/api/auth/login` |
| Authentification | Non requise |
| Fonction | Authentifier un utilisateur |

**Corps de la requête :**

```json
{
  "email": "admin@example.com",
  "password": "mot_de_passe"
}
```

L'adresse électronique est normalisée avant la recherche dans la base de données. Le mot de passe est comparé à son empreinte enregistrée.

**Réponse en cas de succès (200) :**

```json
{
  "message": "Login successful",
  "token": "JWT_TOKEN",
  "user": {
    "id": "IDENTIFIANT_UTILISATEUR",
    "name": "Smart Street Admin",
    "email": "admin@example.com",
    "role": "ADMIN"
  }
}
```

En cas d'identifiants incorrects ou de compte inactif, le serveur retourne une erreur HTTP 401.

### 3.2 Consultation du profil connecté

| Élément | Description |
|---|---|
| Méthode | GET |
| Endpoint | `/api/auth/me` |
| Authentification | JWT requis |
| Fonction | Récupérer les informations de l'utilisateur connecté |

Cette route permet notamment à l'interface de connaître l'identité et le rôle de l'utilisateur authentifié.

## 4. API de gestion des utilisateurs

Les routes de gestion des utilisateurs sont regroupées sous `/api/users`. Elles sont exclusivement réservées aux administrateurs.

### 4.1 Création d'un utilisateur

| Élément | Description |
|---|---|
| Méthode | POST |
| Endpoint | `/api/users` |
| Autorisation | ADMIN |
| Fonction | Créer un compte utilisateur |

**Corps de la requête :**

```json
{
  "name": "Utilisateur Test",
  "email": "user@example.com",
  "password": "mot_de_passe_securise"
}
```

Le nom doit contenir au moins deux caractères et le mot de passe doit comporter au minimum douze caractères. Le rôle attribué automatiquement au compte est `USER`.

Le mot de passe est haché avec bcrypt avant son enregistrement. Il n'est jamais renvoyé dans la réponse de l'API.

**Réponse attendue (201) :** confirmation de création et informations du nouvel utilisateur.

### 4.2 Consultation des utilisateurs

| Élément | Description |
|---|---|
| Méthode | GET |
| Endpoint | `/api/users` |
| Autorisation | ADMIN |
| Fonction | Afficher la liste des utilisateurs |

Les mots de passe ne sont pas inclus dans les données retournées.

### 4.3 Activation ou désactivation d'un compte

| Élément | Description |
|---|---|
| Méthode | PATCH |
| Endpoint | `/api/users/:userId/status` |
| Autorisation | ADMIN |
| Fonction | Modifier l'état d'un compte utilisateur |

**Corps de la requête :**

```json
{
  "active": false
}
```

La valeur `true` active le compte et la valeur `false` le désactive. Seuls les comptes possédant le rôle `USER` sont concernés par cette opération.

Un compte désactivé ne peut plus accéder aux routes protégées, même s'il possède un ancien token encore valide.

### Modifier l'adresse e-mail d'un compte

| Élément | Description |
|---|---|
| Méthode | PATCH |
| Endpoint | `/api/users/:userId/email` |
| Autorisation | ADMIN |
| Fonction | Modifier l'adresse e-mail d'un compte existant |

**Corps de la requête :**

```json
{
  "email": "user@example.com"
}
```

## 5. API de gestion des lampadaires

Les opérations relatives aux appareils sont directement définies dans `server.js`. Elles utilisent le préfixe `/api/devices`.

### 5.1 Consultation de la liste des lampadaires

| Élément | Description |
|---|---|
| Méthode | GET |
| Endpoint | `/api/devices` |
| Authentification | JWT requis |
| Fonction | Consulter les appareils accessibles |

L'administrateur peut consulter l'ensemble des appareils. Un utilisateur classique reçoit uniquement les appareils pour lesquels son identifiant figure dans la liste des utilisateurs autorisés.

### 5.2 Création d'un lampadaire

| Élément | Description |
|---|---|
| Méthode | POST |
| Endpoint | `/api/devices` |
| Autorisation | ADMIN |
| Fonction | Enregistrer un nouvel appareil |

**Corps de la requête :**

```json
{
  "deviceId": "lamp-02",
  "name": "Lampadaire Zone 2",
  "location": "Zone 2",
  "source": "simulated",
  "powerWatts": 60
}
```

Les champs `deviceId`, `name` et `source` sont obligatoires. La source doit être égale à `real` ou `simulated`. La puissance électrique est facultative, mais lorsqu'elle est renseignée, elle doit être un nombre strictement positif.

L'identifiant de chaque appareil doit être unique.

### 5.3 Consultation d'un lampadaire

| Élément | Description |
|---|---|
| Méthode | GET |
| Endpoint | `/api/devices/:deviceId` |
| Authentification | JWT requis |
| Fonction | Consulter les informations d'un appareil |

L'accès est contrôlé en fonction du rôle et des autorisations associées à l'appareil.

### 5.4 Modification d'un lampadaire

| Élément | Description |
|---|---|
| Méthode | PUT |
| Endpoint | `/api/devices/:deviceId` |
| Autorisation | ADMIN |
| Fonction | Modifier les informations d'un appareil |

Les champs modifiables comprennent notamment le nom, l'emplacement, le mode de fonctionnement et la puissance électrique.

**Exemple de requête :**

```json
{
  "name": "Lampadaire Zone 2 - Principal",
  "location": "Entrée Zone 2",
  "mode": "automatic",
  "powerWatts": 60
}
```

Le mode de fonctionnement peut être `automatic` ou `manual`.

### 5.5 Configuration de l'automatisation

| Élément | Description |
|---|---|
| Méthode | PUT |
| Endpoint | `/api/devices/:deviceId/automation` |
| Autorisation | ADMIN |
| Fonction | Configurer les horaires et les paramètres automatiques |

**Exemple de requête :**

```json
{
  "schedule": {
    "enabled": true,
    "onTime": "19:00",
    "offTime": "06:00",
    "timezone": "Africa/Casablanca"
  },
  "automation": {
    "threshold": 30,
    "hysteresis": 5
  }
}
```

La programmation permet de définir les horaires pendant lesquels l'automatisation est autorisée. Le seuil de luminosité et l'hystérésis servent à déterminer le comportement automatique de l'éclairage.

Au moins l'un des deux objets `schedule` ou `automation` doit être fourni. Les heures utilisent le format `HH:mm` et le fuseau horaire doit être reconnu par l'environnement JavaScript.

### 5.6 Attribution des appareils aux utilisateurs

| Élément | Description |
|---|---|
| Méthode | PATCH |
| Endpoint | `/api/devices/:deviceId/authorize` |
| Autorisation | ADMIN |
| Fonction | Gérer les utilisateurs autorisés à accéder à un appareil |

**Corps de la requête :**

```json
{
  "userIds": [
    "IDENTIFIANT_UTILISATEUR_1",
    "IDENTIFIANT_UTILISATEUR_2"
  ]
}
```

Le serveur vérifie que les identifiants correspondent à des comptes `USER` existants et actifs. La liste transmise remplace la liste précédente des utilisateurs autorisés.

### 5.7 Commande manuelle de la LED

| Élément | Description |
|---|---|
| Méthode | POST |
| Endpoint | `/api/devices/:deviceId/command` |
| Autorisation | ADMIN ou USER autorisé |
| Fonction | Commander l'allumage ou l'extinction d'un lampadaire |

**Corps de la requête :**

```json
{
  "led": true
}
```

La valeur `true` demande l'allumage de la LED et `false` demande son extinction.

Cette opération est uniquement autorisée lorsque l'appareil fonctionne en mode manuel et que le broker MQTT est connecté. La commande est publiée sur le canal MQTT associé à l'appareil.

Une publication acceptée par le broker ne constitue pas, à elle seule, une confirmation de l'exécution physique par l'ESP32.

### 5.8 Suppression d'un lampadaire

| Élément | Description |
|---|---|
| Méthode | DELETE |
| Endpoint | `/api/devices/:deviceId` |
| Autorisation | ADMIN |
| Fonction | Supprimer un appareil |

La suppression entraîne également la résolution des alertes associées à l'appareil.

## 6. API de télémétrie et de statistiques

Les routes de télémétrie permettent de consulter les mesures enregistrées dans MongoDB.

### 6.1 Historique des mesures

| Élément | Description |
|---|---|
| Méthode | GET |
| Endpoint | `/api/telemetry` |
| Authentification | JWT requis |
| Fonction | Consulter l'historique des mesures |

Les principaux paramètres de filtrage sont :

| Paramètre | Description |
|---|---|
| `deviceId` | Identifiant du lampadaire |
| `from` | Date de début |
| `to` | Date de fin |
| `page` | Numéro de page |
| `limit` | Nombre de résultats par page |

**Exemple :**

```http
GET /api/telemetry?deviceId=lamp-01&page=1&limit=20
```

Les paramètres de date permettent de limiter la recherche à une période donnée. Les valeurs doivent être des dates interprétables par JavaScript.

### 6.2 Statistiques de télémétrie

| Élément | Description |
|---|---|
| Méthode | GET |
| Endpoint | `/api/telemetry/stats` |
| Authentification | JWT requis |
| Fonction | Obtenir des statistiques calculées à partir des mesures |

Cette route reprend les filtres de l'historique, notamment l'identifiant de l'appareil et la période sélectionnée. Les résultats sont calculés à partir des données enregistrées dans MongoDB.

## 7. API d'estimation énergétique

### 7.1 Statistiques énergétiques

| Élément | Description |
|---|---|
| Méthode | GET |
| Endpoint | `/api/energy/stats` |
| Authentification | JWT requis |
| Fonction | Estimer la consommation et les économies d'énergie |

Les paramètres de filtrage sont similaires à ceux de la télémétrie :

- `deviceId` : sélectionner un lampadaire ;
- `from` : définir le début de la période ;
- `to` : définir la fin de la période.

Le calcul utilise la puissance nominale du lampadaire et les durées pendant lesquelles sa LED est allumée ou éteinte.

L'estimation compare le fonctionnement observé à un scénario de référence dans lequel l'éclairage serait resté allumé pendant toute la durée couverte par les mesures valides.

Les intervalles de télémétrie trop longs sont exclus du calcul afin de limiter les estimations imprécises. La puissance doit être renseignée pour obtenir une estimation énergétique exploitable.

Cette fonctionnalité permet d'évaluer l'intérêt énergétique de l'éclairage intelligent par rapport à un éclairage continu.

## 8. API de gestion des alertes

Les routes d'alertes sont regroupées sous `/api/alerts`. Toutes nécessitent une authentification JWT. L'accès à un appareil reste soumis aux autorisations de l'utilisateur.

### 8.1 Consultation des alertes

| Élément | Description |
|---|---|
| Méthode | GET |
| Endpoint | `/api/alerts` |
| Authentification | JWT requis |
| Fonction | Consulter les alertes |

Les filtres disponibles sont :

| Paramètre | Description |
|---|---|
| `deviceId` | Filtrer par appareil |
| `status` | Filtrer par état : ACTIVE, ACKNOWLEDGED ou RESOLVED |
| `type` | Filtrer par type d'alerte |
| `page` | Numéro de page |
| `limit` | Nombre de résultats |

### 8.2 Simulation d'une panne

| Élément | Description |
|---|---|
| Méthode | POST |
| Endpoint | `/api/alerts/simulate/:deviceId` |
| Autorisation | ADMIN ou USER autorisé |
| Fonction | Générer une alerte de panne simulée |

**Corps de la requête :**

```json
{
  "faultType": "SENSOR_FAILURE"
}
```

Les types de panne reconnus sont :

- `LED_FAILURE` : problème lié à la LED ;
- `SENSOR_FAILURE` : problème lié au capteur ;
- `POWER_FAILURE` : problème lié à l'alimentation.

Le système crée une alerte de type `SIMULATED_FAULT` avec une source `simulated`. Il évite de créer une nouvelle alerte lorsqu'une panne identique est déjà active ou acquittée pour le même appareil.

Cette fonctionnalité facilite les tests du mécanisme de gestion des alertes sans nécessiter de provoquer une panne physique.

### 8.3 Configuration des alertes

| Élément | Description |
|---|---|
| Méthode | PUT |
| Endpoint | `/api/alerts/settings/:deviceId` |
| Autorisation | ADMIN |
| Fonction | Modifier les paramètres de génération des alertes |

Les paramètres configurables concernent la faible luminosité et la détection des anomalies.

**Exemple de structure :**

```json
{
  "lowLuminosity": {
    "enabled": true,
    "threshold": 15
  },
  "anomaly": {
    "enabled": true
  }
}
```

Au moins un des deux paramètres doit être fourni. La configuration est enregistrée au niveau de l'appareil.

### 8.4 Acquittement d'une alerte

| Élément | Description |
|---|---|
| Méthode | PATCH |
| Endpoint | `/api/alerts/:alertId/acknowledge` |
| Authentification | JWT requis |
| Fonction | Marquer une alerte comme prise en charge |

Cette opération permet de signaler qu'une alerte a été consultée et prise en compte par un utilisateur autorisé.

### 8.5 Résolution d'une alerte

| Élément | Description |
|---|---|
| Méthode | PATCH |
| Endpoint | `/api/alerts/:alertId/resolve` |
| Authentification | JWT requis |
| Fonction | Marquer une alerte comme résolue |

Cette opération permet de mettre à jour l'état d'une alerte après le traitement du problème correspondant.

## 9. API du journal d'audit

Le journal d'audit permet de conserver une trace des opérations importantes réalisées dans l'application. Il est particulièrement utile pour assurer la traçabilité des actions administratives et des événements liés à la sécurité.

### 9.1 Consultation du journal

| Élément | Description |
|---|---|
| Méthode | GET |
| Endpoint | `/api/audit` |
| Autorisation | ADMIN |
| Fonction | Consulter l'historique des opérations |

Les paramètres de filtrage disponibles sont :

| Paramètre | Description |
|---|---|
| `action` | Type d'action enregistrée |
| `resourceType` | Type de ressource concernée |
| `resourceId` | Identifiant de la ressource |
| `outcome` | Résultat : SUCCESS ou FAILURE |
| `from` | Date de début |
| `to` | Date de fin |
| `page` | Numéro de page |
| `limit` | Nombre de résultats |

La pagination utilise par défaut la première page et une limite de cinquante éléments. La limite maximale acceptée est de deux cents éléments.

Le journal conserve notamment l'identité de l'acteur, son rôle, l'action effectuée, la ressource concernée, le résultat de l'opération et la date de création.

## 10. Principaux codes de réponse HTTP

L'API utilise les codes HTTP pour indiquer le résultat de chaque opération.

| Code | Signification | Situation typique |
|---|---|---|
| 200 | OK | Consultation ou modification réussie |
| 201 | Created | Création d'un utilisateur, appareil ou alerte |
| 400 | Bad Request | Données invalides ou paramètres incorrects |
| 401 | Unauthorized | Authentification absente ou token invalide |
| 403 | Forbidden | Permissions insuffisantes |
| 404 | Not Found | Ressource inexistante |
| 409 | Conflict | Conflit de données ou opération incompatible avec l'état actuel |
| 500 | Internal Server Error | Erreur interne du serveur |
| 503 | Service Unavailable | Service MQTT indisponible pour une commande |

Les réponses d'erreur sont généralement structurées au format JSON et contiennent un champ `error` décrivant le problème rencontré.

## 11. Sécurité des échanges

Plusieurs mécanismes sont mis en place pour protéger l'accès aux ressources et limiter les opérations non autorisées :

- Authentification des utilisateurs avec JWT.
- Hachage des mots de passe avec bcrypt avant leur stockage.
- Vérification de l'état actif du compte à chaque requête protégée.
- Séparation des permissions entre les rôles ADMIN et USER.
- Vérification des autorisations individuelles sur les lampadaires.
- Validation des paramètres et des données reçues dans les requêtes.
- Exclusion des mots de passe des réponses de consultation.
- Journalisation des opérations importantes et des tentatives de connexion échouées.

Les échanges avec l'API utilisent JSON et les paramètres sensibles, notamment la clé JWT, sont conservés dans les variables d'environnement plutôt que directement dans le code source.

## 12. Conclusion

Les API REST constituent la couche d'échange entre l'interface utilisateur et les services du système Smart Street Lighting. Elles centralisent les opérations de gestion des appareils, de consultation des données, de commande de l'éclairage, de traitement des alertes et de suivi énergétique.

L'organisation des routes, associée à l'authentification JWT et à la gestion des rôles, permet de séparer les responsabilités administratives des opérations accessibles aux utilisateurs ordinaires. Cette architecture facilite également l'intégration ultérieure de l'interface React et de la communication avec les dispositifs ESP32.

**État de l'implémentation :** les routes backend et leurs principaux mécanismes d'accès ont été développés et testés. L'intégration physique avec les ESP32 et la validation de bout en bout des commandes sur le matériel restent à effectuer.
