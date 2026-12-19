cd /d C:\Users\ayadg\Smart-Street-Lighting
copy con documentation\05_Tests_Backend.md

# 5. Tests et validation du backend

## 5.1. Introduction

La phase de test constitue une ‚tape importante dans le d‚veloppement du systŠme Smart Street Lighting. Elle permet de v‚rifier le bon fonctionnement des fonctionnalit‚s d‚velopp‚es dans le backend, de d‚tecter les erreurs et de contr“ler le respect des rŠgles de s‚curit‚.

Les tests pr‚sent‚s dans cette section concernent principalement les API REST, l'authentification, la gestion des dispositifs, le traitement des alertes, les statistiques et la journalisation.

Les v‚rifications ont ‚t‚ r‚alis‚es dans un environnement local utilisant Node.js, MongoDB et un broker MQTT. Elles ne remplacent pas les essais sur les ‚quipements ESP32 physiques, qui seront effectu‚s lors de la phase d'int‚gration mat‚rielle.

## 5.2. Environnement de test

Les tests du backend ont ‚t‚ r‚alis‚s avec les outils suivants :

- **Node.js** : ex‚cution du serveur backend.
- **Express.js** : gestion des routes et des requˆtes HTTP.
- **MongoDB** : stockage et consultation des donn‚es.
- **MQTT** : communication avec le broker.
- **Postman** : envoi de requˆtes HTTP et v‚rification des r‚ponses des API.
- **PowerShell** : automatisation d'une partie des tests fonctionnels.

Le serveur backend est ex‚cut‚ localement et accessible … travers l'adresse suivante :

`http://localhost:3000`

Les tests utilisent des comptes et des dispositifs de test afin de v‚rifier les diff‚rents sc‚narios sans d‚pendre syst‚matiquement du mat‚riel physique.

## 5.3. V‚rification du fonctionnement g‚n‚ral

Avant les tests fonctionnels, plusieurs contr“les ont ‚t‚ r‚alis‚s afin de v‚rifier que les composants n‚cessaires au fonctionnement du backend ‚taient correctement configur‚s.

Les v‚rifications ont notamment port‚ sur :

- Le d‚marrage du serveur Node.js.
- La connexion … MongoDB.
- L'‚tablissement de la connexion avec le broker MQTT.
- La disponibilit‚ des routes de l'application.
- La validit‚ syntaxique des principaux fichiers JavaScript.

Les v‚rifications syntaxiques ont ‚t‚ r‚alis‚es avec la commande `node --check` sur les fichiers concern‚s. Les contr“les effectu‚s n'ont pas r‚v‚l‚ d'erreur syntaxique.

## 5.4. Tests automatis‚s des API REST

Un script PowerShell nomm‚ `smoke-test.ps1` a ‚t‚ d‚velopp‚ pour automatiser les principaux contr“les du backend.

Ce script envoie plusieurs requˆtes HTTP et compare les codes de r‚ponse obtenus avec les r‚sultats attendus. Il permet de v‚rifier rapidement que les principales routes fonctionnent correctement et que certaines donn‚es invalides sont rejet‚es.

Le bilan de cette ex‚cution est le suivant :

| R‚sultat | Nombre |
|---|---:|
| Tests ex‚cut‚s | 16 |
| Tests r‚ussis | 16 |
| Tests ‚chou‚s | 0 |

Le taux de r‚ussite obtenu pour cette campagne de tests est donc de 100 %.

### 5.4.1. Tests d'authentification

Les sc‚narios suivants ont ‚t‚ v‚rifi‚s :

- AccŠs … une route prot‚g‚e sans token : r‚ponse HTTP 401 attendue.
- Tentative de connexion avec des champs manquants : r‚ponse HTTP 400.
- Connexion avec le compte administrateur : authentification r‚ussie.
- Consultation des informations du compte connect‚ : r‚ponse HTTP 200.

Ces tests confirment le fonctionnement des principaux contr“les d'accŠs li‚s … l'authentification.

### 5.4.2. Tests de consultation

Plusieurs routes de consultation ont ‚t‚ test‚es avec un compte administrateur authentifi‚ :

| Fonctionnalit‚ | Route | R‚sultat |
|---|---|---|
| Consultation des utilisateurs | `GET /api/users` | HTTP 200 |
| Consultation des dispositifs | `GET /api/devices` | HTTP 200 |
| Consultation d'un dispositif | `GET /api/devices/lamp-01` | HTTP 200 |
| Historique de t‚l‚m‚trie | `GET /api/telemetry` | HTTP 200 |
| Statistiques de t‚l‚m‚trie | `GET /api/telemetry/stats` | HTTP 200 |
| Statistiques ‚nerg‚tiques | `GET /api/energy/stats` | HTTP 200 |
| Consultation des alertes | `GET /api/alerts` | HTTP 200 |
| Consultation des journaux | `GET /api/audit` | HTTP 200 |

Ces r‚sultats montrent que les principales routes de consultation sont accessibles avec une authentification valide et des droits appropri‚s.

### 5.4.3. Tests de validation des donn‚es

Des requˆtes contenant des informations invalides ont ‚galement ‚t‚ envoy‚es afin de v‚rifier les contr“les r‚alis‚s par le serveur.

Les sc‚narios test‚s comprennent :

- Cr‚ation d'un dispositif avec des donn‚es invalides.
- Modification d'un dispositif avec un mode non autoris‚.
- Envoi d'une configuration automatique vide.
- Transmission d'une commande LED invalide.
- Cr‚ation d'un utilisateur avec des informations invalides.

Les cinq sc‚narios ont retourn‚ une r‚ponse HTTP 400, conform‚ment au comportement attendu.

## 5.5. V‚rification des autorisations

Des tests sp‚cifiques ont ‚t‚ effectu‚s pour v‚rifier que les utilisateurs ne peuvent pas acc‚der aux fonctionnalit‚s qui ne correspondent pas … leurs permissions.

La route de consultation des journaux d'audit a notamment ‚t‚ utilis‚e pour v‚rifier trois situations :

| Sc‚nario | R‚sultat attendu | R‚sultat obtenu |
|---|---|---|
| Requˆte sans token | HTTP 401 | Conforme |
| Requˆte avec un compte USER | HTTP 403 | Conforme |
| Requˆte avec un compte ADMIN | HTTP 200 | Conforme |

Ces r‚sultats confirment que l'accŠs aux journaux d'audit est bien r‚serv‚ aux administrateurs authentifi‚s.

## 5.6. V‚rification de la journalisation

Une campagne de tests compl‚mentaire a ‚t‚ r‚alis‚e afin de v‚rifier l'enregistrement des actions importantes dans la collection `AuditLogs`.

Au total, 15 cat‚gories d'‚v‚nements ont ‚t‚ v‚rifi‚es :

- Connexion r‚ussie et connexion ‚chou‚e.
- Cr‚ation, activation et d‚sactivation d'un utilisateur.
- Cr‚ation, modification et suppression d'un dispositif.
- Modification des paramŠtres automatiques.
- Affectation des utilisateurs … un dispositif.
- Publication d'une commande LED.
- Cr‚ation d'une panne simul‚e.
- Modification des paramŠtres des alertes.
- Prise en charge et r‚solution d'une alerte.

**R‚sultat de la v‚rification : 15 ‚v‚nements sur 15 ont ‚t‚ retrouv‚s dans les journaux d'audit.**

Les contr“les ont ‚galement permis de v‚rifier la pr‚sence des informations de tra‡abilit‚ pr‚vues, notamment l'acteur, le r“le, l'action, la ressource concern‚e et le r‚sultat de l'op‚ration lorsque ces informations sont disponibles.

## 5.7. V‚rification des alertes

Le m‚canisme de gestion des alertes a ‚t‚ v‚rifi‚ … travers plusieurs op‚rations :

- Cr‚ation d'une panne simul‚e de type `SENSOR_FAILURE`.
- V‚rification de l'enregistrement de l'alerte dans MongoDB.
- Modification des paramŠtres de d‚tection.
- Prise en charge d'une alerte.
- R‚solution d'une alerte.
- V‚rification de la journalisation des op‚rations correspondantes.

Ces essais ont permis de confirmer le fonctionnement des principales op‚rations de gestion des alertes et leur int‚gration avec le service d'audit.

Les tests de simulation permettent de v‚rifier le traitement logiciel des ‚v‚nements. Ils ne constituent toutefois pas une validation des pannes physiques des composants.

## 5.8. V‚rification du module ‚nerg‚tique

La route `GET /api/energy/stats` a ‚t‚ test‚e et a retourn‚ une r‚ponse HTTP 200.

Le fonctionnement du calcul repose sur les mesures de t‚l‚m‚trie successives, l'‚tat de la LED et la puissance ‚lectrique configur‚e pour chaque dispositif.

Cependant, les premiers essais ne disposaient pas encore de toutes les conditions n‚cessaires … une estimation ‚nerg‚tique repr‚sentative : la puissance r‚elle de la lampe n'‚tait pas renseign‚e et les mesures disponibles ne formaient pas un intervalle temporel valide pour le calcul.

Le module a donc ‚t‚ v‚rifi‚ au niveau de son accessibilit‚ et de sa r‚ponse API, mais ses r‚sultats ‚nerg‚tiques r‚els devront ˆtre valid‚s ult‚rieurement avec les caract‚ristiques mat‚rielles de la lampe et des mesures suffisamment r‚guliŠres.

Aucune puissance ‚lectrique n'a ‚t‚ suppos‚e ou invent‚e pour produire des r‚sultats.

## 5.9. Limites des tests r‚alis‚s

Les tests effectu‚s valident une partie importante du backend, mais certaines v‚rifications restent n‚cessaires avant de consid‚rer le systŠme comme entiŠrement op‚rationnel.

En particulier :

- Les essais de communication avec un ESP32 physique restent … r‚aliser.
- La r‚ception de mesures provenant du capteur r‚el doit ˆtre v‚rifi‚e.
- L'ex‚cution physique des commandes LED doit ˆtre confirm‚e.
- Le comportement du systŠme en pr‚sence d'interruptions mat‚rielles doit ˆtre test‚.
- Les estimations ‚nerg‚tiques doivent ˆtre confront‚es aux caract‚ristiques r‚elles des lampes.
- L'int‚gration complŠte avec l'interface React doit ˆtre v‚rifi‚e.

Ces limites sont li‚es … la phase actuelle du projet, dans laquelle le d‚veloppement logiciel du backend pr‚cŠde encore l'int‚gration finale du mat‚riel et de l'interface.

## 5.10. Conclusion

Les tests r‚alis‚s ont permis de v‚rifier le fonctionnement des principales fonctionnalit‚s du backend Smart Street Lighting. La campagne automatis‚e a obtenu 16 tests r‚ussis sur 16, sans ‚chec. Les contr“les compl‚mentaires ont ‚galement confirm‚ les restrictions d'accŠs aux routes administratives et la pr‚sence des 15 cat‚gories d'‚v‚nements d'audit v‚rifi‚es.

Ces r‚sultats constituent une validation encourageante de la partie backend d‚velopp‚e. La prochaine ‚tape consistera … compl‚ter les essais avec les ESP32 physiques, … v‚rifier les ‚changes r‚els entre les composants et … r‚aliser les tests d'int‚gration avec l'interface utilisateur.