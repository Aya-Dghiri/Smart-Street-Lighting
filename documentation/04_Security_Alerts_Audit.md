
# 4. Sécurité, gestion des alertes et journalisation

## 4.1. Introduction

La sécurité représente un aspect essentiel du système Smart Street Lighting, car l'application permet de gérer des équipements connectés, de consulter des données et de transmettre des commandes à distance.

Pour protéger ces fonctionnalités, le backend intègre plusieurs mécanismes complémentaires : authentification des utilisateurs, contrôle des autorisations, protection des mots de passe, validation des données reçues et journalisation des opérations importantes.

Le système dispose également d'un mécanisme de gestion des alertes permettant de détecter certaines situations anormales et de faciliter le suivi des équipements.

## 4.2. Authentification des utilisateurs

L'accès aux fonctionnalités protégées nécessite une authentification préalable. Le backend utilise JSON Web Token (JWT) pour gérer les sessions des utilisateurs.

Lorsqu'un utilisateur fournit ses identifiants, le serveur vérifie les informations reçues. Si elles sont correctes et que son compte est actif, un token JWT lui est délivré. Ce token possède une durée de validité de deux heures.

Pour accéder aux routes protégées, le client doit transmettre le token dans l'en-tête HTTP `Authorization`, selon le format Bearer.

A chaque requête protégée, le middleware d'authentification vérifie la validité du token et récupère les informations du compte correspondant depuis MongoDB. Il vérifie également que le compte est toujours actif. Cette vérification permet notamment de bloquer l'accès d'un utilisateur dont le compte a été désactivé.

## 4.3. Protection des mots de passe

Les mots de passe ne sont jamais enregistrés directement en clair dans la base de données. Le backend utilise la bibliothèque `bcryptjs` pour produire une empreinte sécurisée avant leur stockage.

Lors de la création d'un compte, le mot de passe doit contenir au minimum 12 caractères. Il est ensuite haché avec un coût de calcul de 12 avant d'être enregistré.

Au moment de la connexion, le serveur compare le mot de passe fourni avec l'empreinte stockée en base de données à l'aide de bcrypt.

Cette méthode réduit les risques liés à l'exposition des mots de passe en cas d'accès non autorisé à la base de données.

## 4.4. Gestion des rôles et des autorisations

Le système distingue deux rôles principaux : ADMIN et USER. Cette séparation permet de limiter l'accès aux fonctionnalités selon les responsabilités de chaque utilisateur.

### 4.4.1. Rôle ADMIN

L'administrateur dispose des droits de gestion globale. Il peut notamment :

- Créer et consulter les comptes utilisateurs.
- Activer ou désactiver les comptes.
- Créer, modifier et supprimer les dispositifs.
- Configurer les paramètres de fonctionnement automatique.
- Affecter des utilisateurs aux dispositifs.
- Modifier les paramètres des alertes.
- Consulter les journaux d'audit.

### 4.4.2. Rôle USER

L'utilisateur dispose de droits limités aux dispositifs auxquels il est autorisé. Il peut notamment consulter les informations de ses équipements et transmettre une commande manuelle lorsque les conditions nécessaires sont réunies.

Il ne peut pas accéder aux opérations réservées à l'administrateur, comme la gestion globale des utilisateurs et des dispositifs ou la consultation des journaux d'audit.

### 4.4.3. Contrôle des accès

Le contrôle des autorisations est assuré par des middlewares et des vérifications réalisées dans les routes du backend.

Avant d'exécuter une opération, le serveur vérifie le rôle de l'utilisateur et, lorsque cela est nécessaire, son appartenance à la liste des utilisateurs autorisés pour le dispositif concerné.

Cette approche applique le principe du moindre privilège : chaque utilisateur ne dispose que des permissions nécessaires à l'utilisation de l'application.

## 4.5. Protection des échanges et des données

Plusieurs précautions sont intégrées au backend afin de limiter les risques de sécurité :

- Les routes sensibles nécessitent un token JWT valide.
- Les comptes désactivés ne peuvent plus utiliser les routes protégées.
- Les données reçues par les API sont contrôlées avant leur traitement.
- Les dispositifs inconnus ne sont pas acceptés lors du traitement des télémétries.
- Les commandes manuelles sont soumises à des contrôles de mode de fonctionnement et d'autorisation.
- Les paramètres de connexion et les secrets sont placés dans le fichier `.env`, qui n'est pas destiné à être publié sur GitHub.
- Un fichier `.env.example` fournit uniquement des valeurs indicatives pour faciliter la configuration de l'environnement.

Les échanges avec le broker MQTT utilisent également des paramètres de connexion configurables. Les identifiants MQTT sont séparés du code source.

Ces mesures constituent une première base de protection. Dans un déploiement réel, il faudra également configurer les communications chiffrées, les permissions du broker MQTT, les règles réseau et la gestion sécurisée des secrets.

## 4.6. Gestion des alertes

Le système intègre un mécanisme de génération et de suivi des alertes afin de signaler les situations nécessitant une intervention ou une vérification.

Les alertes sont enregistrées dans la collection `Alerts` de MongoDB. Elles comportent notamment le dispositif concerné, le type d'événement, le niveau de gravité, la source, le statut et les dates associées.

### 4.6.1. Alerte de faible luminosité

Une alerte peut être générée lorsque la luminosité mesurée devient inférieure au seuil configuré pour le dispositif.

Le seuil est personnalisable par l'administrateur. Lorsque la luminosité revient à une valeur acceptable, l'alerte correspondante peut être résolue automatiquement.

### 4.6.2. Détection des anomalies

Le système peut détecter une variation importante de luminosité entre deux mesures successives.

Lorsque l'écart dépasse 50 points et que la détection des anomalies est activée, une alerte est créée. Ce mécanisme permet de signaler des changements inhabituels qui méritent une vérification.

### 4.6.3. Détection des dispositifs hors ligne

Le backend surveille régulièrement la date de dernière télémétrie reçue.

Lorsqu'un dispositif ne transmet plus de données pendant au moins 30 secondes, son statut passe à `offline` et une alerte critique est créée.

Lorsque la communication reprend et qu'une télémétrie valide est reçue, le statut redevient `online` et l'alerte correspondante est résolue.

### 4.6.4. Simulation des pannes

Afin de tester le mécanisme de gestion des alertes sans attendre une panne physique, le backend permet de simuler certains types de défaillances :

- `LED_FAILURE` : défaillance de la LED.
- `SENSOR_FAILURE` : défaillance du capteur.
- `POWER_FAILURE` : problème d'alimentation.

Ces événements sont identifiés comme des alertes simulées. Ils permettent de vérifier le fonctionnement du système de notification et de suivi sans présenter une panne fictive comme un incident matériel réel.

### 4.6.5. Cycle de vie des alertes

Une alerte peut passer par plusieurs états :

- `ACTIVE` : l'alerte est créée et nécessite une vérification.
- `ACKNOWLEDGED` : un utilisateur autorisé a pris connaissance de l'alerte.
- `RESOLVED` : le problème est considéré comme résolu.

Les utilisateurs autorisés peuvent consulter les alertes et effectuer les opérations de prise en charge ou de résolution selon leurs permissions.

Le système évite également de créer plusieurs alertes actives ou déjà prises en charge pour un même type de panne sur un même dispositif.

## 4.7. Journalisation et traçabilité des actions

Pour renforcer la traçabilité, le backend intègre un service de journalisation qui enregistre les opérations importantes effectuées dans l'application.

Les informations sont conservées dans la collection `AuditLogs` de MongoDB.

Chaque entrée peut contenir :

- L'identifiant et l'adresse e-mail de l'acteur.
- Son rôle dans l'application.
- Le type d'action effectuée.
- Le type et l'identifiant de la ressource concernée.
- Des informations complémentaires sur l'opération.
- Le résultat de l'opération : `SUCCESS` ou `FAILURE`.
- L'adresse IP et le navigateur ou client utilisé.
- La date de l'événement.

Les événements suivis comprennent notamment les connexions réussies ou échouées, la création et la modification des utilisateurs, les opérations sur les dispositifs, les commandes LED, la gestion des alertes et les changements de configuration.

La consultation des journaux est réservée au rôle ADMIN. Des filtres permettent de rechercher les événements par action, ressource, résultat ou période.

Les journaux facilitent ainsi l'analyse des opérations, la détection d'activités inhabituelles et le suivi des modifications réalisées dans le système.

Les mots de passe et les tokens JWT ne sont pas enregistrés dans ces journaux.

## 4.8. Protection des données personnelles et contexte marocain

Dans le contexte marocain, le traitement des données personnelles doit tenir compte de la loi n° 09-08 relative à la protection des personnes physiques à l'égard du traitement des données à caractère personnel, ainsi que du rôle de la Commission Nationale de contrôle de la protection des Données à caractère Personnel (CNDP).

Dans notre application, certaines informations peuvent être considérées comme des données personnelles, notamment les noms, les adresses e-mail, les informations relatives aux comptes utilisateurs et certaines traces d'activité.

La conception du système prend en considération plusieurs principes de protection :

- Limiter les informations collectées aux besoins du fonctionnement de l'application.
- Restreindre l'accès aux informations selon les rôles et les autorisations.
- Protéger les mots de passe par hachage.
- Éviter l'enregistrement de secrets dans les journaux.
- Séparer les paramètres confidentiels du code source.
- Limiter la consultation des journaux d'audit aux administrateurs autorisés.

Dans le cadre d'un déploiement réel, il sera nécessaire de préciser les finalités du traitement, les durées de conservation, les droits des personnes concernées et les mesures de sécurité applicables. Les formalités éventuellement nécessaires auprès de la CNDP devront également être étudiées selon la nature exacte du traitement.

Ces éléments permettent de prendre en compte la protection des données dès la conception du système, sans considérer que la seule présence de mécanismes techniques garantit à elle seule la conformité juridique.

## 4.9. Conclusion

La sécurité, la gestion des alertes et la journalisation contribuent directement à la fiabilité du système Smart Street Lighting. L'authentification JWT, le hachage des mots de passe et le contrôle des rôles permettent de protéger les fonctionnalités de l'application et de limiter les accès non autorisés.

En parallèle, le mécanisme d'alertes facilite la détection des situations anormales, tandis que les journaux d'audit assurent une meilleure traçabilité des opérations.

L'ensemble de ces mécanismes constitue une base de sécurité adaptée au projet. Des vérifications et des mesures complémentaires resteront nécessaires avant tout déploiement dans un environnement réel.