
# 3. Communication MQTT et stockage des donn‚es dans MongoDB

## 3.1. Pr‚sentation g‚n‚rale

La communication entre les dispositifs IoT et le serveur repose sur le protocole MQTT (Message Queuing Telemetry Transport). Ce protocole l‚ger, bas‚ sur un modŠle de publication et d'abonnement (*Publish/Subscribe*), est particuliŠrement adapt‚ aux systŠmes embarqu‚s et aux environnements IoT o— les ressources r‚seau peuvent ˆtre limit‚es.

Dans notre systŠme d'‚clairage intelligent, MQTT assure l'‚change des informations entre les dispositifs ESP32 et le backend Node.js. Les mesures de luminosit‚ et l'‚tat de la LED sont transmis au serveur, tandis que les commandes de contr“le sont publi‚es … destination des dispositifs concern‚s.

MongoDB est utilis‚ pour conserver les donn‚es collect‚es et les informations n‚cessaires … la gestion du systŠme. Cette organisation permet de consulter l'historique des mesures, de suivre l'‚tat des ‚quipements et de produire des statistiques.

## 3.2. Organisation des topics MQTT

Les ‚changes MQTT sont organis‚s autour d'un pr‚fixe configurable, d‚fini dans le fichier `.env` … travers la variable `MQTT_TOPIC_PREFIX`.

Deux cat‚gories principales de topics sont utilis‚es :

| Topic | R“le |
|---|---|
| `PREFIXE/DEVICE_ID/telemetry` | Transmission des mesures et de l'‚tat de la LED vers le backend. |
| `PREFIXE/DEVICE_ID/command` | Transmission des commandes du backend vers le dispositif. |

Le backend s'abonne au topic g‚n‚ral `PREFIXE/+/telemetry`. Le caractŠre g‚n‚rique `+` permet de recevoir les messages de t‚l‚m‚trie de plusieurs dispositifs sans devoir cr‚er un abonnement distinct pour chacun.

Lorsqu'un message est re‡u, le serveur v‚rifie que le topic correspond bien … l'identifiant du dispositif indiqu‚ dans le contenu du message. Cette v‚rification permet d'‚viter les incoh‚rences entre le topic et les donn‚es re‡ues.

## 3.3. Transmission des donn‚es de t‚l‚m‚trie

Chaque message de t‚l‚m‚trie contient les informations n‚cessaires au suivi du dispositif :

| Champ | Description |
|---|---|
| `deviceId` | Identifiant unique du dispositif. |
| `source` | Origine des donn‚es : `real` ou `simulated`. |
| `luminosity` | Niveau de luminosit‚ mesur‚, compris entre 0 et 100. |
| `led` | tat de la LED : `true` (allum‚e) ou `false` (‚teinte). |
| `timestamp` | Date et heure associ‚es … la mesure. |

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

Le champ `source` permet de distinguer les donn‚es issues d'un dispositif r‚el de celles produites dans un environnement simul‚. Cette distinction facilite les tests et l'interpr‚tation des r‚sultats.

A la r‚ception d'un message, le backend effectue plusieurs contr“les : pr‚sence et validit‚ de l'identifiant, correspondance du topic, origine autoris‚e, type num‚rique de la luminosit‚, respect de son intervalle de valeurs et validit‚ de l'‚tat de la LED. Le serveur v‚rifie ‚galement la validit‚ de l'horodatage lorsqu'il est fourni.

Les messages associ‚s … un dispositif inconnu ne sont pas enregistr‚s.

## 3.4. Transmission des commandes vers les dispositifs

Le backend permet de transmettre une commande afin de modifier l'‚tat de la LED … distance. La commande est publi‚e sur le topic :

`PREFIXE/DEVICE_ID/command`

Le format utilis‚ est le suivant :

```json
{
  "deviceId": "lamp-01",
  "command": "LED_SET",
  "led": true,
  "timestamp": "2026-12-19T14:30:00.000Z"
}
```

La propri‚t‚ `command` indique l'op‚ration … effectuer, tandis que `led` repr‚sente l'‚tat demand‚.

Les publications de commandes utilisent le niveau de qualit‚ de service MQTT QoS 1, avec l'option `retain` d‚sactiv‚e. QoS 1 permet au broker de prendre en charge la livraison du message au moins une fois. Le backend v‚rifie ‚galement la disponibilit‚ de la connexion MQTT avant de publier une commande.

Le contr“le manuel est autoris‚ lorsque le dispositif est en mode manuel et que l'utilisateur possŠde les droits n‚cessaires. En mode automatique, le serveur d‚termine l'‚tat souhait‚ de la LED … partir des mesures de luminosit‚ et des paramŠtres configur‚s.

La publication r‚ussie d'une commande signifie que le broker MQTT a accept‚ le message. Elle ne constitue pas, … elle seule, une preuve que le dispositif physique a ex‚cut‚ la commande. Une confirmation peut ˆtre observ‚e lorsque le backend re‡oit ensuite une t‚l‚m‚trie indiquant l'‚tat attendu de la LED.

## 3.5. Gestion de la connexion MQTT

La connexion au broker MQTT est ‚tablie par le backend … partir des paramŠtres d‚finis dans le fichier `.env`. Les informations de connexion sont ainsi s‚par‚es du code source.

Le backend utilise notamment les paramŠtres suivants :

- `MQTT_HOST` : adresse du broker MQTT.
- `MQTT_USERNAME` : nom d'utilisateur, si une authentification est configur‚e.
- `MQTT_PASSWORD` : mot de passe, si une authentification est configur‚e.
- `MQTT_TOPIC_PREFIX` : pr‚fixe utilis‚ pour organiser les topics.

Un m‚canisme de reconnexion automatique est configur‚ avec un d‚lai de 3 secondes (`reconnectPeriod: 3000`). Lorsque la connexion est r‚tablie, le serveur s'abonne de nouveau au topic g‚n‚ral de t‚l‚m‚trie.

## 3.6. Stockage des donn‚es dans MongoDB

MongoDB constitue la base de donn‚es du systŠme. Elle permet de stocker les informations sous forme de documents JSON-like (BSON), ce qui facilite la manipulation de donn‚es structur‚es et ‚volutives.

Les principales collections utilis‚es sont les suivantes :

- **Users** : informations des utilisateurs, r“les et ‚tat des comptes.
- **Devices** : caract‚ristiques des dispositifs, configuration, mode de fonctionnement, ‚tat de connexion et utilisateurs autoris‚s.
- **Telemetry** : historique des mesures de luminosit‚ et de l'‚tat des LED.
- **Alerts** : ‚v‚nements et alertes g‚n‚r‚s par le systŠme.
- **AuditLogs** : historique des actions effectu‚es sur l'application.

La collection `Telemetry` contient notamment les champs `deviceId`, `timestamp`, `source`, `luminosity` et `led`. Elle conserve ‚galement les dates de cr‚ation et de mise … jour g‚r‚es par Mongoose.

## 3.7. Indexation des donn‚es de t‚l‚m‚trie

Afin d'am‚liorer les performances des consultations, des index MongoDB sont d‚finis sur la collection `Telemetry`.

Deux index sont notamment utilis‚s :

- Un index sur `timestamp`, permettant d'acc‚l‚rer certaines recherches temporelles.
- Un index compos‚ sur `{ deviceId: 1, timestamp: -1 }`, adapt‚ aux recherches des mesures d'un dispositif donn‚, tri‚es de la plus r‚cente … la plus ancienne.

Ces index correspondent aux principales op‚rations r‚alis‚es par le backend, notamment l'affichage de l'historique, le filtrage par p‚riode et la r‚cup‚ration des derniŠres mesures d'un ‚quipement.

## 3.8. Traitement des messages re‡us

Lorsqu'une nouvelle t‚l‚m‚trie arrive, le backend suit un processus organis‚ :

1. R‚ception du message MQTT et lecture de son topic.
2. Conversion du contenu JSON et validation des champs.
3. V‚rification de l'existence du dispositif correspondant dans MongoDB.
4. Recherche de la mesure pr‚c‚dente afin de disposer du contexte n‚cessaire au traitement des alertes.
5. Enregistrement de la nouvelle mesure dans la collection `Telemetry`.
6. Mise … jour de l'‚tat de la LED, de la date de derniŠre activit‚ et de l'origine des donn‚es dans la collection `Devices`.
7. Traitement des alertes li‚es … la luminosit‚ et … l'‚tat de connexion.
8. V‚rification ‚ventuelle d'une commande automatique en attente.

Ce traitement permet de maintenir une coh‚rence entre les mesures re‡ues, l'‚tat enregistr‚ des ‚quipements et les ‚v‚nements g‚n‚r‚s par le systŠme.

## 3.9. D‚tection des dispositifs hors ligne

Le suivi de la disponibilit‚ des dispositifs repose sur la date de leur derniŠre t‚l‚m‚trie re‡ue. Le backend v‚rifie r‚guliŠrement cette information … l'aide d'un processus ex‚cut‚ toutes les 5 secondes.

Lorsqu'un dispositif ne transmet plus de donn‚es pendant une dur‚e sup‚rieure ou ‚gale … 30 secondes, son statut passe … `offline`. Une alerte critique de type hors ligne est alors cr‚‚e.

A la r‚ception d'une nouvelle t‚l‚m‚trie valide, le serveur met … jour la date de derniŠre activit‚, r‚tablit le statut `online` et r‚sout l'alerte hors ligne correspondante.

Cette m‚thode permet de d‚tecter une interruption de communication mˆme si le dispositif ne transmet pas explicitement un message de d‚connexion. Elle repose donc sur la r‚gularit‚ des transmissions et sur le contr“le de leur anciennet‚.

## 3.10. Exploitation des donn‚es collect‚es

Les donn‚es stock‚es dans MongoDB ne servent pas uniquement … conserver un historique. Elles permettent ‚galement de produire des informations utiles … la supervision et … l'‚valuation du fonctionnement du systŠme.

Le backend propose notamment :

- La consultation de l'historique des mesures avec des filtres par dispositif et par p‚riode.
- Le calcul de la luminosit‚ moyenne, minimale et maximale.
- Le comptage des ‚tats de LED allum‚e et ‚teinte.
- L'estimation de la consommation ‚nerg‚tique et des ‚conomies potentielles … partir des mesures disponibles et de la puissance configur‚e pour chaque dispositif.

L'estimation ‚nerg‚tique repose sur les intervalles entre deux mesures successives. Les intervalles trop longs, d‚passant le d‚lai de d‚tection hors ligne, sont exclus afin de limiter les estimations peu fiables. Aucune dur‚e n'est extrapol‚e avant la premiŠre mesure ou aprŠs la derniŠre.

La pr‚cision de ces estimations d‚pend de la disponibilit‚ de mesures suffisamment r‚guliŠres et de la connaissance de la puissance r‚elle des lampes.

## 3.11. Conclusion

L'association de MQTT et de MongoDB constitue un ‚l‚ment central de l'architecture du systŠme d'‚clairage intelligent. MQTT assure les ‚changes entre les dispositifs et le backend, tandis que MongoDB garantit la conservation et l'exploitation des informations collect‚es.

Cette organisation permet de superviser les ‚quipements, de g‚rer les commandes … distance, de d‚tecter les interruptions de communication et de pr‚parer l'analyse des performances ‚nerg‚tiques. Elle fournit ainsi une base technique adapt‚e … l'‚volution du projet vers une int‚gration complŠte avec les dispositifs ESP32 physiques.