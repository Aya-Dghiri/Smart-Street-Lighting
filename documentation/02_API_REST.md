
# 02 - Documentation des API REST

## 1. Pr‚sentation g‚n‚rale

Le backend du systŠme Smart Street Lighting expose une API REST qui assure la communication entre l'interface utilisateur et les diff‚rents services de l'application. Elle permet notamment de g‚rer les lampadaires, de consulter les mesures collect‚es, de transmettre des commandes, de configurer les paramŠtres d'automatisation et de suivre les alertes g‚n‚r‚es par le systŠme.

Les ‚changes entre le client et le serveur utilisent le format JSON. Les requˆtes sont trait‚es par une application Node.js d‚velopp‚e avec Express, tandis que MongoDB assure la persistance des donn‚es.

Les routes principales sont organis‚es par fonctionnalit‚ et regroup‚es sous le pr‚fixe `/api`.

**Adresse locale du serveur :**

```text
http://localhost:3000
```

## 2. Principes d'authentification et d'autorisation

L'accŠs aux fonctionnalit‚s prot‚g‚es repose sur un m‚canisme d'authentification utilisant les JSON Web Tokens (JWT).

Lorsqu'un utilisateur fournit des identifiants valides … l'endpoint de connexion, le serveur v‚rifie son mot de passe … l'aide de bcrypt, puis g‚nŠre un token JWT dont la dur‚e de validit‚ est de deux heures.

Pour acc‚der aux routes prot‚g‚es, le client doit transmettre ce token dans l'en-tˆte HTTP `Authorization` :

```http
Authorization: Bearer VOTRE_TOKEN_JWT
```

A chaque requˆte prot‚g‚e, le middleware d'authentification v‚rifie la validit‚ du token et contr“le ‚galement que le compte correspondant existe toujours et reste actif.

Le systŠme distingue deux r“les :

- **ADMIN :** dispose des droits d'administration sur les utilisateurs, les appareils, les paramŠtres, les alertes et les journaux d'audit.
- **USER :** accŠde uniquement aux lampadaires qui lui ont ‚t‚ attribu‚s et aux fonctionnalit‚s autoris‚es sur ces appareils.

Une requˆte non authentifi‚e ou accompagn‚e d'un token invalide est refus‚e. Un utilisateur qui ne possŠde pas les permissions n‚cessaires re‡oit une r‚ponse d'accŠs interdit.

## 3. API d'authentification

Les routes d'authentification sont regroup‚es sous `/api/auth`.

### 3.1 Connexion

| l‚ment | Description |
|---|---|
| M‚thode | POST |
| Endpoint | `/api/auth/login` |
| Authentification | Non requise |
| Fonction | Authentifier un utilisateur |

**Corps de la requˆte :**

```json
{
  "email": "admin@example.com",
  "password": "mot_de_passe"
}
```

L'adresse ‚lectronique est normalis‚e avant la recherche dans la base de donn‚es. Le mot de passe est compar‚ … son empreinte enregistr‚e.

**R‚ponse en cas de succŠs (200) :**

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

### 3.2 Consultation du profil connect‚

| l‚ment | Description |
|---|---|
| M‚thode | GET |
| Endpoint | `/api/auth/me` |
| Authentification | JWT requis |
| Fonction | R‚cup‚rer les informations de l'utilisateur connect‚ |

Cette route permet notamment … l'interface de connaŒtre l'identit‚ et le r“le de l'utilisateur authentifi‚.

## 4. API de gestion des utilisateurs

Les routes de gestion des utilisateurs sont regroup‚es sous `/api/users`. Elles sont exclusivement r‚serv‚es aux administrateurs.

### 4.1 Cr‚ation d'un utilisateur

| l‚ment | Description |
|---|---|
| M‚thode | POST |
| Endpoint | `/api/users` |
| Autorisation | ADMIN |
| Fonction | Cr‚er un compte utilisateur |

**Corps de la requˆte :**

```json
{
  "name": "Utilisateur Test",
  "email": "user@example.com",
  "password": "mot_de_passe_securise"
}
```

Le nom doit contenir au moins deux caractŠres et le mot de passe doit comporter au minimum douze caractŠres. Le r“le attribu‚ automatiquement au compte est `USER`.

Le mot de passe est hach‚ avec bcrypt avant son enregistrement. Il n'est jamais renvoy‚ dans la r‚ponse de l'API.

**R‚ponse attendue (201) :** confirmation de cr‚ation et informations du nouvel utilisateur.

### 4.2 Consultation des utilisateurs

| l‚ment | Description |
|---|---|
| M‚thode | GET |
| Endpoint | `/api/users` |
| Autorisation | ADMIN |
| Fonction | Afficher la liste des utilisateurs |

Les mots de passe ne sont pas inclus dans les donn‚es retourn‚es.

### 4.3 Activation ou d‚sactivation d'un compte

| l‚ment | Description |
|---|---|
| M‚thode | PATCH |
| Endpoint | `/api/users/:userId/status` |
| Autorisation | ADMIN |
| Fonction | Modifier l'‚tat d'un compte utilisateur |

**Corps de la requˆte :**

```json
{
  "active": false
}
```

La valeur `true` active le compte et la valeur `false` le d‚sactive. Seuls les comptes poss‚dant le r“le `USER` sont concern‚s par cette op‚ration.

Un compte d‚sactiv‚ ne peut plus acc‚der aux routes prot‚g‚es, mˆme s'il possŠde un ancien token encore valide.

## 5. API de gestion des lampadaires

Les op‚rations relatives aux appareils sont directement d‚finies dans `server.js`. Elles utilisent le pr‚fixe `/api/devices`.

### 5.1 Consultation de la liste des lampadaires

| l‚ment | Description |
|---|---|
| M‚thode | GET |
| Endpoint | `/api/devices` |
| Authentification | JWT requis |
| Fonction | Consulter les appareils accessibles |

L'administrateur peut consulter l'ensemble des appareils. Un utilisateur classique re‡oit uniquement les appareils pour lesquels son identifiant figure dans la liste des utilisateurs autoris‚s.

### 5.2 Cr‚ation d'un lampadaire

| l‚ment | Description |
|---|---|
| M‚thode | POST |
| Endpoint | `/api/devices` |
| Autorisation | ADMIN |
| Fonction | Enregistrer un nouvel appareil |

**Corps de la requˆte :**

```json
{
  "deviceId": "lamp-02",
  "name": "Lampadaire Zone 2",
  "location": "Zone 2",
  "source": "simulated",
  "powerWatts": 60
}
```

Les champs `deviceId`, `name` et `source` sont obligatoires. La source doit ˆtre ‚gale … `real` ou `simulated`. La puissance ‚lectrique est facultative, mais lorsqu'elle est renseign‚e, elle doit ˆtre un nombre strictement positif.

L'identifiant de chaque appareil doit ˆtre unique.

### 5.3 Consultation d'un lampadaire

| l‚ment | Description |
|---|---|
| M‚thode | GET |
| Endpoint | `/api/devices/:deviceId` |
| Authentification | JWT requis |
| Fonction | Consulter les informations d'un appareil |

L'accŠs est contr“l‚ en fonction du r“le et des autorisations associ‚es … l'appareil.

### 5.4 Modification d'un lampadaire

| l‚ment | Description |
|---|---|
| M‚thode | PUT |
| Endpoint | `/api/devices/:deviceId` |
| Autorisation | ADMIN |
| Fonction | Modifier les informations d'un appareil |

Les champs modifiables comprennent notamment le nom, l'emplacement, le mode de fonctionnement et la puissance ‚lectrique.

**Exemple de requˆte :**

```json
{
  "name": "Lampadaire Zone 2 - Principal",
  "location": "Entr‚e Zone 2",
  "mode": "automatic",
  "powerWatts": 60
}
```

Le mode de fonctionnement peut ˆtre `automatic` ou `manual`.

### 5.5 Configuration de l'automatisation

| l‚ment | Description |
|---|---|
| M‚thode | PUT |
| Endpoint | `/api/devices/:deviceId/automation` |
| Autorisation | ADMIN |
| Fonction | Configurer les horaires et les paramŠtres automatiques |

**Exemple de requˆte :**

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

La programmation permet de d‚finir les horaires pendant lesquels l'automatisation est autoris‚e. Le seuil de luminosit‚ et l'hyst‚r‚sis servent … d‚terminer le comportement automatique de l'‚clairage.

Au moins l'un des deux objets `schedule` ou `automation` doit ˆtre fourni. Les heures utilisent le format `HH:mm` et le fuseau horaire doit ˆtre reconnu par l'environnement JavaScript.

### 5.6 Attribution des appareils aux utilisateurs

| l‚ment | Description |
|---|---|
| M‚thode | PATCH |
| Endpoint | `/api/devices/:deviceId/authorize` |
| Autorisation | ADMIN |
| Fonction | G‚rer les utilisateurs autoris‚s … acc‚der … un appareil |

**Corps de la requˆte :**

```json
{
  "userIds": [
    "IDENTIFIANT_UTILISATEUR_1",
    "IDENTIFIANT_UTILISATEUR_2"
  ]
}
```

Le serveur v‚rifie que les identifiants correspondent … des comptes `USER` existants et actifs. La liste transmise remplace la liste pr‚c‚dente des utilisateurs autoris‚s.

### 5.7 Commande manuelle de la LED

| l‚ment | Description |
|---|---|
| M‚thode | POST |
| Endpoint | `/api/devices/:deviceId/command` |
| Autorisation | ADMIN ou USER autoris‚ |
| Fonction | Commander l'allumage ou l'extinction d'un lampadaire |

**Corps de la requˆte :**

```json
{
  "led": true
}
```

La valeur `true` demande l'allumage de la LED et `false` demande son extinction.

Cette op‚ration est uniquement autoris‚e lorsque l'appareil fonctionne en mode manuel et que le broker MQTT est connect‚. La commande est publi‚e sur le canal MQTT associ‚ … l'appareil.

Une publication accept‚e par le broker ne constitue pas, … elle seule, une confirmation de l'ex‚cution physique par l'ESP32.

### 5.8 Suppression d'un lampadaire

| l‚ment | Description |
|---|---|
| M‚thode | DELETE |
| Endpoint | `/api/devices/:deviceId` |
| Autorisation | ADMIN |
| Fonction | Supprimer un appareil |

La suppression entraŒne ‚galement la r‚solution des alertes associ‚es … l'appareil.

## 6. API de t‚l‚m‚trie et de statistiques

Les routes de t‚l‚m‚trie permettent de consulter les mesures enregistr‚es dans MongoDB.

### 6.1 Historique des mesures

| l‚ment | Description |
|---|---|
| M‚thode | GET |
| Endpoint | `/api/telemetry` |
| Authentification | JWT requis |
| Fonction | Consulter l'historique des mesures |

Les principaux paramŠtres de filtrage sont :

| ParamŠtre | Description |
|---|---|
| `deviceId` | Identifiant du lampadaire |
| `from` | Date de d‚but |
| `to` | Date de fin |
| `page` | Num‚ro de page |
| `limit` | Nombre de r‚sultats par page |

**Exemple :**

```http
GET /api/telemetry?deviceId=lamp-01&page=1&limit=20
```

Les paramŠtres de date permettent de limiter la recherche … une p‚riode donn‚e. Les valeurs doivent ˆtre des dates interpr‚tables par JavaScript.

### 6.2 Statistiques de t‚l‚m‚trie

| l‚ment | Description |
|---|---|
| M‚thode | GET |
| Endpoint | `/api/telemetry/stats` |
| Authentification | JWT requis |
| Fonction | Obtenir des statistiques calcul‚es … partir des mesures |

Cette route reprend les filtres de l'historique, notamment l'identifiant de l'appareil et la p‚riode s‚lectionn‚e. Les r‚sultats sont calcul‚s … partir des donn‚es enregistr‚es dans MongoDB.

## 7. API d'estimation ‚nerg‚tique

### 7.1 Statistiques ‚nerg‚tiques

| l‚ment | Description |
|---|---|
| M‚thode | GET |
| Endpoint | `/api/energy/stats` |
| Authentification | JWT requis |
| Fonction | Estimer la consommation et les ‚conomies d'‚nergie |

Les paramŠtres de filtrage sont similaires … ceux de la t‚l‚m‚trie :

- `deviceId` : s‚lectionner un lampadaire ;
- `from` : d‚finir le d‚but de la p‚riode ;
- `to` : d‚finir la fin de la p‚riode.

Le calcul utilise la puissance nominale du lampadaire et les dur‚es pendant lesquelles sa LED est allum‚e ou ‚teinte.

L'estimation compare le fonctionnement observ‚ … un sc‚nario de r‚f‚rence dans lequel l'‚clairage serait rest‚ allum‚ pendant toute la dur‚e couverte par les mesures valides.

Les intervalles de t‚l‚m‚trie trop longs sont exclus du calcul afin de limiter les estimations impr‚cises. La puissance doit ˆtre renseign‚e pour obtenir une estimation ‚nerg‚tique exploitable.

Cette fonctionnalit‚ permet d'‚valuer l'int‚rˆt ‚nerg‚tique de l'‚clairage intelligent par rapport … un ‚clairage continu.

## 8. API de gestion des alertes

Les routes d'alertes sont regroup‚es sous `/api/alerts`. Toutes n‚cessitent une authentification JWT. L'accŠs … un appareil reste soumis aux autorisations de l'utilisateur.

### 8.1 Consultation des alertes

| l‚ment | Description |
|---|---|
| M‚thode | GET |
| Endpoint | `/api/alerts` |
| Authentification | JWT requis |
| Fonction | Consulter les alertes |

Les filtres disponibles sont :

| ParamŠtre | Description |
|---|---|
| `deviceId` | Filtrer par appareil |
| `status` | Filtrer par ‚tat : ACTIVE, ACKNOWLEDGED ou RESOLVED |
| `type` | Filtrer par type d'alerte |
| `page` | Num‚ro de page |
| `limit` | Nombre de r‚sultats |

### 8.2 Simulation d'une panne

| l‚ment | Description |
|---|---|
| M‚thode | POST |
| Endpoint | `/api/alerts/simulate/:deviceId` |
| Autorisation | ADMIN ou USER autoris‚ |
| Fonction | G‚n‚rer une alerte de panne simul‚e |

**Corps de la requˆte :**

```json
{
  "faultType": "SENSOR_FAILURE"
}
```

Les types de panne reconnus sont :

- `LED_FAILURE` : problŠme li‚ … la LED ;
- `SENSOR_FAILURE` : problŠme li‚ au capteur ;
- `POWER_FAILURE` : problŠme li‚ … l'alimentation.

Le systŠme cr‚e une alerte de type `SIMULATED_FAULT` avec une source `simulated`. Il ‚vite de cr‚er une nouvelle alerte lorsqu'une panne identique est d‚j… active ou acquitt‚e pour le mˆme appareil.

Cette fonctionnalit‚ facilite les tests du m‚canisme de gestion des alertes sans n‚cessiter de provoquer une panne physique.

### 8.3 Configuration des alertes

| l‚ment | Description |
|---|---|
| M‚thode | PUT |
| Endpoint | `/api/alerts/settings/:deviceId` |
| Autorisation | ADMIN |
| Fonction | Modifier les paramŠtres de g‚n‚ration des alertes |

Les paramŠtres configurables concernent la faible luminosit‚ et la d‚tection des anomalies.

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

Au moins un des deux paramŠtres doit ˆtre fourni. La configuration est enregistr‚e au niveau de l'appareil.

### 8.4 Acquittement d'une alerte

| l‚ment | Description |
|---|---|
| M‚thode | PATCH |
| Endpoint | `/api/alerts/:alertId/acknowledge` |
| Authentification | JWT requis |
| Fonction | Marquer une alerte comme prise en charge |

Cette op‚ration permet de signaler qu'une alerte a ‚t‚ consult‚e et prise en compte par un utilisateur autoris‚.

### 8.5 R‚solution d'une alerte

| l‚ment | Description |
|---|---|
| M‚thode | PATCH |
| Endpoint | `/api/alerts/:alertId/resolve` |
| Authentification | JWT requis |
| Fonction | Marquer une alerte comme r‚solue |

Cette op‚ration permet de mettre … jour l'‚tat d'une alerte aprŠs le traitement du problŠme correspondant.

## 9. API du journal d'audit

Le journal d'audit permet de conserver une trace des op‚rations importantes r‚alis‚es dans l'application. Il est particuliŠrement utile pour assurer la tra‡abilit‚ des actions administratives et des ‚v‚nements li‚s … la s‚curit‚.

### 9.1 Consultation du journal

| l‚ment | Description |
|---|---|
| M‚thode | GET |
| Endpoint | `/api/audit` |
| Autorisation | ADMIN |
| Fonction | Consulter l'historique des op‚rations |

Les paramŠtres de filtrage disponibles sont :

| ParamŠtre | Description |
|---|---|
| `action` | Type d'action enregistr‚e |
| `resourceType` | Type de ressource concern‚e |
| `resourceId` | Identifiant de la ressource |
| `outcome` | R‚sultat : SUCCESS ou FAILURE |
| `from` | Date de d‚but |
| `to` | Date de fin |
| `page` | Num‚ro de page |
| `limit` | Nombre de r‚sultats |

La pagination utilise par d‚faut la premiŠre page et une limite de cinquante ‚l‚ments. La limite maximale accept‚e est de deux cents ‚l‚ments.

Le journal conserve notamment l'identit‚ de l'acteur, son r“le, l'action effectu‚e, la ressource concern‚e, le r‚sultat de l'op‚ration et la date de cr‚ation.

## 10. Principaux codes de r‚ponse HTTP

L'API utilise les codes HTTP pour indiquer le r‚sultat de chaque op‚ration.

| Code | Signification | Situation typique |
|---|---|---|
| 200 | OK | Consultation ou modification r‚ussie |
| 201 | Created | Cr‚ation d'un utilisateur, appareil ou alerte |
| 400 | Bad Request | Donn‚es invalides ou paramŠtres incorrects |
| 401 | Unauthorized | Authentification absente ou token invalide |
| 403 | Forbidden | Permissions insuffisantes |
| 404 | Not Found | Ressource inexistante |
| 409 | Conflict | Conflit de donn‚es ou op‚ration incompatible avec l'‚tat actuel |
| 500 | Internal Server Error | Erreur interne du serveur |
| 503 | Service Unavailable | Service MQTT indisponible pour une commande |

Les r‚ponses d'erreur sont g‚n‚ralement structur‚es au format JSON et contiennent un champ `error` d‚crivant le problŠme rencontr‚.

## 11. S‚curit‚ des ‚changes

Plusieurs m‚canismes sont mis en place pour prot‚ger l'accŠs aux ressources et limiter les op‚rations non autoris‚es :

- Authentification des utilisateurs avec JWT.
- Hachage des mots de passe avec bcrypt avant leur stockage.
- V‚rification de l'‚tat actif du compte … chaque requˆte prot‚g‚e.
- S‚paration des permissions entre les r“les ADMIN et USER.
- V‚rification des autorisations individuelles sur les lampadaires.
- Validation des paramŠtres et des donn‚es re‡ues dans les requˆtes.
- Exclusion des mots de passe des r‚ponses de consultation.
- Journalisation des op‚rations importantes et des tentatives de connexion ‚chou‚es.

Les ‚changes avec l'API utilisent JSON et les paramŠtres sensibles, notamment la cl‚ JWT, sont conserv‚s dans les variables d'environnement plut“t que directement dans le code source.

## 12. Conclusion

Les API REST constituent la couche d'‚change entre l'interface utilisateur et les services du systŠme Smart Street Lighting. Elles centralisent les op‚rations de gestion des appareils, de consultation des donn‚es, de commande de l'‚clairage, de traitement des alertes et de suivi ‚nerg‚tique.

L'organisation des routes, associ‚e … l'authentification JWT et … la gestion des r“les, permet de s‚parer les responsabilit‚s administratives des op‚rations accessibles aux utilisateurs ordinaires. Cette architecture facilite ‚galement l'int‚gration ult‚rieure de l'interface React et de la communication avec les dispositifs ESP32.

**tat de l'impl‚mentation :** les routes backend et leurs principaux m‚canismes d'accŠs ont ‚t‚ d‚velopp‚s et test‚s. L'int‚gration physique avec les ESP32 et la validation de bout en bout des commandes sur le mat‚riel restent … effectuer.
