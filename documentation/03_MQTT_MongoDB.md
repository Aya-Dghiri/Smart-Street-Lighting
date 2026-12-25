
# 3. Communication MQTT et stockage des données dans MongoDB

## 3.1. Présentation générale

La communication entre les dispositifs IoT et le serveur repose sur le protocole MQTT (Message Queuing Telemetry Transport). Ce protocole léger, basé sur un modèle de publication et d'abonnement (*Publish/Subscribe*), est particulièrement adapté aux systèmes embarqués et aux environnements IoT où les ressources réseau peuvent être limitées.

Dans notre système d'éclairage intelligent, MQTT assure l'échange des informations entre les dispositifs ESP32 et le backend Node.js. Les mesures de luminosité et l'état de la LED sont transmis au serveur, tandis que les commandes de contrôle sont publiées à destination des dispositifs concernés.

MongoDB est utilisé pour conserver les données collectées et les informations nécessaires à la gestion du système. Cette organisation permet de consulter l'historique des mesures, de suivre l'état des équipements et de produire des statistiques.

## 3.2. Organisation des topics MQTT

Les échanges MQTT sont organisés autour d'un préfixe configurable, défini dans le fichier `.env` à travers la variable `MQTT_TOPIC_PREFIX`.

Trois topics sont utilisés :

| Topic | Rôle |
|---|---|
| `PREFIXE/DEVICE_ID/telemetry` | Transmission des mesures et de l'état de la LED vers le backend. |
| `PREFIXE/DEVICE_ID/command` | Transmission des commandes du backend vers le dispositif. |
| `PREFIXE/DEVICE_ID/status` | État de connexion publié par le dispositif (message retenu et Last Will). |

Le backend s'abonne au topic général `PREFIXE/+/telemetry`. Le caractère générique `+` permet de recevoir les messages de télémétrie de plusieurs dispositifs sans devoir créer un abonnement distinct pour chacun.

Lorsqu'un message est reçu, le serveur vérifie que le topic correspond bien à l'identifiant du dispositif indiqué dans le contenu du message. Cette vérification permet d'éviter les incohérences entre le topic et les données reçues.

## 3.3. Transmission des données de télémétrie

Chaque message de télémétrie contient les informations nécessaires au suivi du dispositif :

| Champ | Description |
|---|---|
| `deviceId` | Identifiant unique du dispositif. |
| `source` | Origine des données : `real` ou `simulated`. |
| `luminosity` | Niveau de luminosité mesuré, compris entre 0 et 100. |
| `led` | État de la LED : `true` (allumée) ou `false` (éteinte). |
| `timestamp` | Date et heure associées à la mesure. |

Exemple de message JSON :

```json
{
  "deviceId": "lamp-01",
  "source": "simulated",
  "luminosity": 25,
  "led": true,
  "timestamp": "2026-12-19T14:30:00.000Z"
}
```

Le champ `source` permet de distinguer les données issues d'un dispositif réel de celles produites dans un environnement simulé. Cette distinction facilite les tests et l'interprétation des résultats.

A la réception d'un message, le backend effectue plusieurs contrôles : présence et validité de l'identifiant, correspondance du topic, origine autorisée, type numérique de la luminosité, respect de son intervalle de valeurs et validité de l'état de la LED. Le serveur vérifie également la validité de l'horodatage lorsqu'il est fourni.

Les messages associés à un dispositif inconnu ne sont pas enregistrés.

## 3.4. Transmission des commandes vers les dispositifs

Le backend permet de transmettre une commande afin de modifier l'état de la LED à distance. La commande est publiée sur le topic :

`PREFIXE/DEVICE_ID/command`

Le format utilisé est le suivant :

```json
{
  "deviceId": "lamp-01",
  "command": "LED_SET",
  "led": true,
  "timestamp": "2026-12-19T14:30:00.000Z"
}
```

La propriété `command` indique l'opération à effectuer, tandis que `led` représente l'état demandé.

Les publications de commandes utilisent le niveau de qualité de service MQTT QoS 1, avec l'option `retain` désactivée. QoS 1 permet au broker de prendre en charge la livraison du message au moins une fois. Le backend vérifie également la disponibilité de la connexion MQTT avant de publier une commande.

Le contrôle manuel est autorisé lorsque le dispositif est en mode manuel et que l'utilisateur possède les droits nécessaires. En mode automatique, le serveur détermine l'état souhaité de la LED à partir des mesures de luminosité et des paramètres configurés.

La publication réussie d'une commande signifie que le broker MQTT a accepté le message. Elle ne constitue pas, à elle seule, une preuve que le dispositif physique a exécuté la commande. Une confirmation peut être observée lorsque le backend reçoit ensuite une télémétrie indiquant l'état attendu de la LED.

## 3.5. Gestion de la connexion MQTT

La connexion au broker MQTT est établie par le backend à partir des paramètres définis dans le fichier `.env`. Les informations de connexion sont ainsi séparées du code source.

Le backend utilise notamment les paramètres suivants :

- `MQTT_HOST` : adresse du broker MQTT.
- `MQTT_USERNAME` : nom d'utilisateur, si une authentification est configurée.
- `MQTT_PASSWORD` : mot de passe, si une authentification est configurée.
- `MQTT_TOPIC_PREFIX` : préfixe utilisé pour organiser les topics.

Un mécanisme de reconnexion automatique est configuré avec un délai de 3 secondes (`reconnectPeriod: 3000`). Lorsque la connexion est rétablie, le serveur s'abonne de nouveau au topic général de télémétrie.

## 3.6. Stockage des données dans MongoDB

MongoDB constitue la base de données du système. Elle permet de stocker les informations sous forme de documents JSON-like (BSON), ce qui facilite la manipulation de données structurées et évolutives.

Les principales collections utilisées sont les suivantes :

- **Users** : informations des utilisateurs, rôles et état des comptes.
- **Devices** : caractéristiques des dispositifs, configuration, mode de fonctionnement, état de connexion et utilisateurs autorisés.
- **Telemetry** : historique des mesures de luminosité et de l'état des LED.
- **Alerts** : événements et alertes générés par le système.
- **AuditLogs** : historique des actions effectuées sur l'application.

La collection `Telemetry` contient notamment les champs `deviceId`, `timestamp`, `source`, `luminosity` et `led`. Elle conserve également les dates de création et de mise à jour gérées par Mongoose.

## 3.7. Indexation des données de télémétrie

Afin d'améliorer les performances des consultations, des index MongoDB sont définis sur la collection `Telemetry`.

Deux index sont notamment utilisés :

- Un index sur `timestamp`, permettant d'accélérer certaines recherches temporelles.
- Un index composé sur `{ deviceId: 1, timestamp: -1 }`, adapté aux recherches des mesures d'un dispositif donné, triées de la plus récente à la plus ancienne.

Ces index correspondent aux principales opérations réalisées par le backend, notamment l'affichage de l'historique, le filtrage par période et la récupération des dernières mesures d'un équipement.

## 3.8. Traitement des messages reçus

Lorsqu'une nouvelle télémétrie arrive, le backend suit un processus organisé :

1. Réception du message MQTT et lecture de son topic.
2. Conversion du contenu JSON et validation des champs.
3. Vérification de l'existence du dispositif correspondant dans MongoDB.
4. Recherche de la mesure précédente afin de disposer du contexte nécessaire au traitement des alertes.
5. Enregistrement de la nouvelle mesure dans la collection `Telemetry`.
6. Mise à jour de l'état de la LED, de la date de dernière activité et de l'origine des données dans la collection `Devices`.
7. Traitement des alertes liées à la luminosité et à l'état de connexion.
8. Vérification éventuelle d'une commande automatique en attente.

Ce traitement permet de maintenir une cohérence entre les mesures reçues, l'état enregistré des équipements et les événements générés par le système.

## 3.9. Détection des dispositifs hors ligne

Le suivi de la disponibilité des dispositifs repose sur la date de leur dernière télémétrie reçue. Le backend vérifie régulièrement cette information à l'aide d'un processus exécuté toutes les 5 secondes.

Lorsqu'un dispositif ne transmet plus de données pendant une durée supérieure ou égale à 30 secondes, son statut passe à `offline`. Une alerte critique de type hors ligne est alors créée.

A la réception d'une nouvelle télémétrie valide, le serveur met à jour la date de dernière activité, rétablit le statut `online` et résout l'alerte hors ligne correspondante.

Cette méthode permet de détecter une interruption de communication même si le dispositif ne transmet pas explicitement un message de déconnexion. Elle repose donc sur la régularité des transmissions et sur le contrôle de leur ancienneté.

## 3.10. Exploitation des données collectées

Les données stockées dans MongoDB ne servent pas uniquement à conserver un historique. Elles permettent également de produire des informations utiles à la supervision et à l'évaluation du fonctionnement du système.

Le backend propose notamment :

- La consultation de l'historique des mesures avec des filtres par dispositif et par période.
- Le calcul de la luminosité moyenne, minimale et maximale.
- Le comptage des états de LED allumée et éteinte.
- L'estimation de la consommation énergétique et des économies potentielles à partir des mesures disponibles et de la puissance configurée pour chaque dispositif.

L'estimation énergétique repose sur les intervalles entre deux mesures successives. Les intervalles trop longs, dépassant le délai de détection hors ligne, sont exclus afin de limiter les estimations peu fiables. Aucune durée n'est extrapolée avant la première mesure ou après la dernière.

La précision de ces estimations dépend de la disponibilité de mesures suffisamment régulières et de la connaissance de la puissance réelle des lampes.

## 3.11. Conclusion

L'association de MQTT et de MongoDB constitue un élément central de l'architecture du système d'éclairage intelligent. MQTT assure les échanges entre les dispositifs et le backend, tandis que MongoDB garantit la conservation et l'exploitation des informations collectées.

Cette organisation permet de superviser les équipements, de gérer les commandes à distance, de détecter les interruptions de communication et de préparer l'analyse des performances énergétiques. Elle fournit ainsi une base technique adaptée à l'évolution du projet vers une intégration complète avec les dispositifs ESP32 physiques.