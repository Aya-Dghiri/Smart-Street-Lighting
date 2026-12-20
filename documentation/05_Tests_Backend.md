

# 5. Tests et validation du backend

## 5.1. Introduction

La phase de test constitue une étape importante dans le développement du système Smart Street Lighting. Elle permet de vérifier le fonctionnement des fonctionnalités développées dans le backend, de détecter les erreurs et de contrôler le respect des règles de sécurité.

Les tests présentés dans cette section concernent principalement les API REST, l'authentification, la gestion des dispositifs, le traitement des alertes, les statistiques, la journalisation ainsi que la communication entre le backend, le broker MQTT et MongoDB.

Les vérifications ont été réalisées le 19 décembre 2026 dans un environnement local utilisant Node.js, MongoDB et un broker MQTT. Elles ne remplacent pas les essais sur les équipements ESP32 physiques, qui seront effectués lors de la phase d'intégration matérielle.

## 5.2. Environnement de test

Les tests du backend ont été réalisés avec les outils suivants :

- **Node.js** : exécution du serveur backend.
- **Express.js** : gestion des routes et des requêtes HTTP.
- **MongoDB** : stockage et consultation des données.
- **MQTT** : communication avec le broker.
- **Postman** : envoi de requêtes HTTP et vérification des réponses des API.
- **PowerShell** : automatisation d'une partie des tests fonctionnels.
- **Client MQTT Node.js** : publication de messages de télémétrie pour vérifier le traitement côté backend.

Le serveur backend est exécuté localement et accessible à travers l'adresse suivante :

`http://localhost:3000`

Les tests utilisent des comptes et des dispositifs temporaires afin de vérifier les différents scénarios sans dépendre systématiquement du matériel physique.

## 5.3. Vérification du fonctionnement général

Avant les tests fonctionnels, plusieurs contrôles ont été réalisés afin de vérifier que les composants nécessaires au fonctionnement du backend étaient correctement configurés.

Les vérifications ont notamment porté sur :

- Le démarrage du serveur Node.js.
- La connexion à MongoDB.
- L'établissement de la connexion avec le broker MQTT.
- La disponibilité des routes de l'application.
- La validité syntaxique des principaux fichiers JavaScript.

Les vérifications syntaxiques ont été réalisées avec la commande `node --check` sur les fichiers concernés. Les contrôles effectués n'ont pas révélé d'erreur syntaxique.

## 5.4. Tests automatisés des API REST

Un script PowerShell nommé `smoke-test.ps1` a été développé pour automatiser les principaux contrôles du backend.

Ce script envoie plusieurs requêtes HTTP et compare les codes de réponse obtenus avec les résultats attendus. Il permet de vérifier rapidement que les principales routes fonctionnent correctement et que certaines données invalides sont rejetées.

Le bilan de cette exécution est le suivant :

| Résultat | Nombre |
|---|---:|
| Tests exécutés | 16 |
| Tests réussis | 16 |
| Tests échoués | 0 |

Le taux de réussite obtenu pour cette campagne de tests est donc de 100 %.

### 5.4.1. Tests d'authentification

Les scénarios suivants ont été vérifiés :

- Accès à une route protégée sans token : réponse HTTP 401 attendue.
- Tentative de connexion avec des champs manquants : réponse HTTP 400.
- Connexion avec le compte administrateur : authentification réussie.
- Consultation des informations du compte connecté : réponse HTTP 200.

Ces tests confirment le fonctionnement des principaux contrôles d'accès liés à l'authentification.

### 5.4.2. Tests de consultation

Plusieurs routes de consultation ont été testées avec un compte administrateur authentifié :

| Fonctionnalité | Route | Résultat |
|---|---|---|
| Consultation des utilisateurs | `GET /api/users` | HTTP 200 |
| Consultation des dispositifs | `GET /api/devices` | HTTP 200 |
| Consultation d'un dispositif | `GET /api/devices/lamp-01` | HTTP 200 |
| Historique de télémétrie | `GET /api/telemetry` | HTTP 200 |
| Statistiques de télémétrie | `GET /api/telemetry/stats` | HTTP 200 |
| Statistiques énergétiques | `GET /api/energy/stats` | HTTP 200 |
| Consultation des alertes | `GET /api/alerts` | HTTP 200 |
| Consultation des journaux | `GET /api/audit` | HTTP 200 |

Ces résultats montrent que les principales routes de consultation sont accessibles avec une authentification valide et des droits appropriés.

### 5.4.3. Tests de validation des données

Des requêtes contenant des informations invalides ont également été envoyées afin de vérifier les contrôles réalisés par le serveur.

Les scénarios testés comprennent :

- Création d'un dispositif avec des données invalides.
- Modification d'un dispositif avec un mode non autorisé.
- Envoi d'une configuration automatique vide.
- Transmission d'une commande LED invalide.
- Création d'un utilisateur avec des informations invalides.

Les cinq scénarios ont retourné une réponse HTTP 400, conformément au comportement attendu.

## 5.5. Tests d'intégration MQTT et MongoDB

Une campagne de tests d'intégration a été réalisée à l'aide d'un script Node.js nommé `mqtt-validation.js`.

L'objectif était de vérifier le parcours d'une mesure depuis sa publication sur le broker MQTT jusqu'à son traitement par le backend et son enregistrement dans MongoDB.

Pour cette campagne, un dispositif temporaire a été créé directement dans la base de données. Un client MQTT a ensuite publié différents messages de télémétrie sur le topic correspondant. Cette méthode permet de tester le traitement logiciel sans utiliser un ESP32 physique.

Six scénarios ont été exécutés :

| N° | Scénario testé | Résultat |
|---|---|---|
| 1 | Réception d'une mesure valide et actualisation de l'état du dispositif | Réussi |
| 2 | Réception d'un doublon portant le même horodatage | Réussi |
| 3 | Rejet d'une mesure contenant une date future | Réussi |
| 4 | Enregistrement d'une mesure ancienne sans modification de l'état courant | Réussi |
| 5 | Enregistrement d'une mesure retardée sans écrasement de l'état courant | Réussi |
| 6 | Traitement ordonné de plusieurs messages successifs pour un même dispositif | Réussi |

Le résultat de cette campagne est le suivant :

| Résultat | Nombre |
|---|---:|
| Tests exécutés | 6 |
| Tests réussis | 6 |
| Tests échoués | 0 |

Le taux de réussite est donc de 100 %.

Ces essais confirment notamment que les mesures retardées peuvent être conservées dans l'historique sans remplacer l'état courant du dispositif par une information plus ancienne. Ils vérifient également le mécanisme de traitement séquentiel des messages reçus pour un même dispositif.

À la fin de l'exécution, les données du dispositif temporaire, ainsi que ses éventuelles données de télémétrie et alertes associées, ont été supprimées. Les données du dispositif principal `lamp-01` n'ont pas été utilisées pour ces essais.

Il convient toutefois de préciser que ces tests utilisent un client MQTT logiciel. Ils valident le traitement des messages par le backend, mais ne constituent pas une validation de la communication avec un ESP32 physique.

## 5.6. Vérification des autorisations

Des tests spécifiques ont été effectués pour vérifier que les utilisateurs ne peuvent pas accéder aux fonctionnalités qui ne correspondent pas à leurs permissions.

La route de consultation des journaux d'audit a notamment été utilisée pour vérifier trois situations :

| Scénario | Résultat attendu | Résultat obtenu |
|---|---|---|
| Requête sans token | HTTP 401 | Conforme |
| Requête avec un compte USER | HTTP 403 | Conforme |
| Requête avec un compte ADMIN | HTTP 200 | Conforme |

Ces résultats confirment que l'accès aux journaux d'audit est bien réservé aux administrateurs authentifiés.

## 5.7. Vérification de la journalisation

Une campagne de tests complémentaire a été réalisée afin de vérifier l'enregistrement des actions importantes dans la collection `AuditLogs`.

Au total, 15 catégories d'événements ont été vérifiées :

- Connexion réussie et connexion échouée.
- Création, activation et désactivation d'un utilisateur.
- Création, modification et suppression d'un dispositif.
- Modification des paramètres automatiques.
- Affectation des utilisateurs à un dispositif.
- Publication d'une commande LED.
- Création d'une panne simulée.
- Modification des paramètres des alertes.
- Prise en charge et résolution d'une alerte.

**Résultat de la vérification : 15 événements sur 15 ont été retrouvés dans les journaux d'audit.**

Les contrôles ont également permis de vérifier la présence des informations de traçabilité prévues, notamment l'acteur, le rôle, l'action, la ressource concernée et le résultat de l'opération lorsque ces informations sont disponibles.

## 5.8. Vérification des alertes

Le mécanisme de gestion des alertes a été vérifié à travers plusieurs opérations :

- Création d'une panne simulée de type `SENSOR_FAILURE`.
- Vérification de l'enregistrement de l'alerte dans MongoDB.
- Modification des paramètres de détection.
- Prise en charge d'une alerte.
- Résolution d'une alerte.
- Vérification de la journalisation des opérations correspondantes.

Ces essais ont permis de confirmer le fonctionnement des principales opérations de gestion des alertes et leur intégration avec le service d'audit.

Les tests de simulation permettent de vérifier le traitement logiciel des événements. Ils ne constituent toutefois pas une validation des pannes physiques des composants.

## 5.9. Vérification du module énergétique

La route `GET /api/energy/stats` a été testée et a retourné une réponse HTTP 200.

Le fonctionnement du calcul repose sur les mesures de télémétrie successives, l'état de la LED et la puissance électrique configurée pour chaque dispositif.

Cependant, les premiers essais ne disposaient pas encore de toutes les conditions nécessaires à une estimation énergétique représentative : la puissance réelle de la lampe n'était pas renseignée et les mesures disponibles ne formaient pas un intervalle temporel valide pour le calcul.

Le module a donc été vérifié au niveau de son accessibilité et de sa réponse API, mais ses résultats énergétiques réels devront être validés ultérieurement avec les caractéristiques matérielles de la lampe et des mesures suffisamment régulières.

Aucune puissance électrique n'a été supposée ou inventée pour produire des résultats.

## 5.10. Limites des tests réalisés

Les tests effectués valident une partie importante du backend, mais certaines vérifications restent nécessaires avant de considérer le système comme entièrement opérationnel.

En particulier :

- Les essais de communication avec un ESP32 physique restent à réaliser.
- La réception de mesures provenant du capteur réel doit être vérifiée.
- L'exécution physique des commandes LED doit être confirmée.
- Le comportement du système en présence d'interruptions matérielles doit être testé.
- Les estimations énergétiques doivent être confrontées aux caractéristiques réelles des lampes.
- L'intégration complète avec l'interface React doit être vérifiée.

Ces limites sont liées à la phase actuelle du projet, dans laquelle le développement logiciel du backend précède encore l'intégration finale du matériel et de l'interface.

## 5.11. Conclusion

Les tests réalisés ont permis de vérifier le fonctionnement des principales fonctionnalités du backend Smart Street Lighting. La campagne automatisée des API REST a obtenu 16 tests réussis sur 16. Les essais d'intégration MQTT et MongoDB ont également abouti à 6 tests réussis sur 6.

Les contrôles complémentaires ont confirmé les restrictions d'accès aux routes administratives ainsi que la présence des 15 catégories d'événements d'audit vérifiées.

Ces résultats constituent une validation encourageante de la partie backend développée. La prochaine étape consistera à compléter les essais avec les ESP32 physiques, à vérifier les échanges réels entre les composants et à réaliser les tests d'intégration avec l'interface utilisateur.
