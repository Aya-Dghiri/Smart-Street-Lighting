
# 4. S‚curit‚, gestion des alertes et journalisation

## 4.1. Introduction

La s‚curit‚ repr‚sente un aspect essentiel du systŠme Smart Street Lighting, car l'application permet de g‚rer des ‚quipements connect‚s, de consulter des donn‚es et de transmettre des commandes … distance.

Pour prot‚ger ces fonctionnalit‚s, le backend intŠgre plusieurs m‚canismes compl‚mentaires : authentification des utilisateurs, contr“le des autorisations, protection des mots de passe, validation des donn‚es re‡ues et journalisation des op‚rations importantes.

Le systŠme dispose ‚galement d'un m‚canisme de gestion des alertes permettant de d‚tecter certaines situations anormales et de faciliter le suivi des ‚quipements.

## 4.2. Authentification des utilisateurs

L'accŠs aux fonctionnalit‚s prot‚g‚es n‚cessite une authentification pr‚alable. Le backend utilise JSON Web Token (JWT) pour g‚rer les sessions des utilisateurs.

Lorsqu'un utilisateur fournit ses identifiants, le serveur v‚rifie les informations re‡ues. Si elles sont correctes et que son compte est actif, un token JWT lui est d‚livr‚. Ce token possŠde une dur‚e de validit‚ de deux heures.

Pour acc‚der aux routes prot‚g‚es, le client doit transmettre le token dans l'en-tˆte HTTP `Authorization`, selon le format Bearer.

A chaque requˆte prot‚g‚e, le middleware d'authentification v‚rifie la validit‚ du token et r‚cupŠre les informations du compte correspondant depuis MongoDB. Il v‚rifie ‚galement que le compte est toujours actif. Cette v‚rification permet notamment de bloquer l'accŠs d'un utilisateur dont le compte a ‚t‚ d‚sactiv‚.

## 4.3. Protection des mots de passe

Les mots de passe ne sont jamais enregistr‚s directement en clair dans la base de donn‚es. Le backend utilise la bibliothŠque `bcryptjs` pour produire une empreinte s‚curis‚e avant leur stockage.

Lors de la cr‚ation d'un compte, le mot de passe doit contenir au minimum 12 caractŠres. Il est ensuite hach‚ avec un co–t de calcul de 12 avant d'ˆtre enregistr‚.

Au moment de la connexion, le serveur compare le mot de passe fourni avec l'empreinte stock‚e en base de donn‚es … l'aide de bcrypt.

Cette m‚thode r‚duit les risques li‚s … l'exposition des mots de passe en cas d'accŠs non autoris‚ … la base de donn‚es.

## 4.4. Gestion des r“les et des autorisations

Le systŠme distingue deux r“les principaux : ADMIN et USER. Cette s‚paration permet de limiter l'accŠs aux fonctionnalit‚s selon les responsabilit‚s de chaque utilisateur.

### 4.4.1. R“le ADMIN

L'administrateur dispose des droits de gestion globale. Il peut notamment :

- Cr‚er et consulter les comptes utilisateurs.
- Activer ou d‚sactiver les comptes.
- Cr‚er, modifier et supprimer les dispositifs.
- Configurer les paramŠtres de fonctionnement automatique.
- Affecter des utilisateurs aux dispositifs.
- Modifier les paramŠtres des alertes.
- Consulter les journaux d'audit.

### 4.4.2. R“le USER

L'utilisateur dispose de droits limit‚s aux dispositifs auxquels il est autoris‚. Il peut notamment consulter les informations de ses ‚quipements et transmettre une commande manuelle lorsque les conditions n‚cessaires sont r‚unies.

Il ne peut pas acc‚der aux op‚rations r‚serv‚es … l'administrateur, comme la gestion globale des utilisateurs et des dispositifs ou la consultation des journaux d'audit.

### 4.4.3. Contr“le des accŠs

Le contr“le des autorisations est assur‚ par des middlewares et des v‚rifications r‚alis‚es dans les routes du backend.

Avant d'ex‚cuter une op‚ration, le serveur v‚rifie le r“le de l'utilisateur et, lorsque cela est n‚cessaire, son appartenance … la liste des utilisateurs autoris‚s pour le dispositif concern‚.

Cette approche applique le principe du moindre privilŠge : chaque utilisateur ne dispose que des permissions n‚cessaires … l'utilisation de l'application.

## 4.5. Protection des ‚changes et des donn‚es

Plusieurs pr‚cautions sont int‚gr‚es au backend afin de limiter les risques de s‚curit‚ :

- Les routes sensibles n‚cessitent un token JWT valide.
- Les comptes d‚sactiv‚s ne peuvent plus utiliser les routes prot‚g‚es.
- Les donn‚es re‡ues par les API sont contr“l‚es avant leur traitement.
- Les dispositifs inconnus ne sont pas accept‚s lors du traitement des t‚l‚m‚tries.
- Les commandes manuelles sont soumises … des contr“les de mode de fonctionnement et d'autorisation.
- Les paramŠtres de connexion et les secrets sont plac‚s dans le fichier `.env`, qui n'est pas destin‚ … ˆtre publi‚ sur GitHub.
- Un fichier `.env.example` fournit uniquement des valeurs indicatives pour faciliter la configuration de l'environnement.

Les ‚changes avec le broker MQTT utilisent ‚galement des paramŠtres de connexion configurables. Les identifiants MQTT sont s‚par‚s du code source.

Ces mesures constituent une premiŠre base de protection. Dans un d‚ploiement r‚el, il faudra ‚galement configurer les communications chiffr‚es, les permissions du broker MQTT, les rŠgles r‚seau et la gestion s‚curis‚e des secrets.

## 4.6. Gestion des alertes

Le systŠme intŠgre un m‚canisme de g‚n‚ration et de suivi des alertes afin de signaler les situations n‚cessitant une intervention ou une v‚rification.

Les alertes sont enregistr‚es dans la collection `Alerts` de MongoDB. Elles comportent notamment le dispositif concern‚, le type d'‚v‚nement, le niveau de gravit‚, la source, le statut et les dates associ‚es.

### 4.6.1. Alerte de faible luminosit‚

Une alerte peut ˆtre g‚n‚r‚e lorsque la luminosit‚ mesur‚e devient inf‚rieure au seuil configur‚ pour le dispositif.

Le seuil est personnalisable par l'administrateur. Lorsque la luminosit‚ revient … une valeur acceptable, l'alerte correspondante peut ˆtre r‚solue automatiquement.

### 4.6.2. D‚tection des anomalies

Le systŠme peut d‚tecter une variation importante de luminosit‚ entre deux mesures successives.

Lorsque l'‚cart d‚passe 50 points et que la d‚tection des anomalies est activ‚e, une alerte est cr‚‚e. Ce m‚canisme permet de signaler des changements inhabituels qui m‚ritent une v‚rification.

### 4.6.3. D‚tection des dispositifs hors ligne

Le backend surveille r‚guliŠrement la date de derniŠre t‚l‚m‚trie re‡ue.

Lorsqu'un dispositif ne transmet plus de donn‚es pendant au moins 30 secondes, son statut passe … `offline` et une alerte critique est cr‚‚e.

Lorsque la communication reprend et qu'une t‚l‚m‚trie valide est re‡ue, le statut redevient `online` et l'alerte correspondante est r‚solue.

### 4.6.4. Simulation des pannes

Afin de tester le m‚canisme de gestion des alertes sans attendre une panne physique, le backend permet de simuler certains types de d‚faillances :

- `LED_FAILURE` : d‚faillance de la LED.
- `SENSOR_FAILURE` : d‚faillance du capteur.
- `POWER_FAILURE` : problŠme d'alimentation.

Ces ‚v‚nements sont identifi‚s comme des alertes simul‚es. Ils permettent de v‚rifier le fonctionnement du systŠme de notification et de suivi sans pr‚senter une panne fictive comme un incident mat‚riel r‚el.

### 4.6.5. Cycle de vie des alertes

Une alerte peut passer par plusieurs ‚tats :

- `ACTIVE` : l'alerte est cr‚‚e et n‚cessite une v‚rification.
- `ACKNOWLEDGED` : un utilisateur autoris‚ a pris connaissance de l'alerte.
- `RESOLVED` : le problŠme est consid‚r‚ comme r‚solu.

Les utilisateurs autoris‚s peuvent consulter les alertes et effectuer les op‚rations de prise en charge ou de r‚solution selon leurs permissions.

Le systŠme ‚vite ‚galement de cr‚er plusieurs alertes actives ou d‚j… prises en charge pour un mˆme type de panne sur un mˆme dispositif.

## 4.7. Journalisation et tra‡abilit‚ des actions

Pour renforcer la tra‡abilit‚, le backend intŠgre un service de journalisation qui enregistre les op‚rations importantes effectu‚es dans l'application.

Les informations sont conserv‚es dans la collection `AuditLogs` de MongoDB.

Chaque entr‚e peut contenir :

- L'identifiant et l'adresse e-mail de l'acteur.
- Son r“le dans l'application.
- Le type d'action effectu‚e.
- Le type et l'identifiant de la ressource concern‚e.
- Des informations compl‚mentaires sur l'op‚ration.
- Le r‚sultat de l'op‚ration : `SUCCESS` ou `FAILURE`.
- L'adresse IP et le navigateur ou client utilis‚.
- La date de l'‚v‚nement.

Les ‚v‚nements suivis comprennent notamment les connexions r‚ussies ou ‚chou‚es, la cr‚ation et la modification des utilisateurs, les op‚rations sur les dispositifs, les commandes LED, la gestion des alertes et les changements de configuration.

La consultation des journaux est r‚serv‚e au r“le ADMIN. Des filtres permettent de rechercher les ‚v‚nements par action, ressource, r‚sultat ou p‚riode.

Les journaux facilitent ainsi l'analyse des op‚rations, la d‚tection d'activit‚s inhabituelles et le suivi des modifications r‚alis‚es dans le systŠme.

Les mots de passe et les tokens JWT ne sont pas enregistr‚s dans ces journaux.

## 4.8. Protection des donn‚es personnelles et contexte marocain

Dans le contexte marocain, le traitement des donn‚es personnelles doit tenir compte de la loi nø 09-08 relative … la protection des personnes physiques … l'‚gard du traitement des donn‚es … caractŠre personnel, ainsi que du r“le de la Commission Nationale de contr“le de la protection des Donn‚es … caractŠre Personnel (CNDP).

Dans notre application, certaines informations peuvent ˆtre consid‚r‚es comme des donn‚es personnelles, notamment les noms, les adresses e-mail, les informations relatives aux comptes utilisateurs et certaines traces d'activit‚.

La conception du systŠme prend en consid‚ration plusieurs principes de protection :

- Limiter les informations collect‚es aux besoins du fonctionnement de l'application.
- Restreindre l'accŠs aux informations selon les r“les et les autorisations.
- Prot‚ger les mots de passe par hachage.
- viter l'enregistrement de secrets dans les journaux.
- S‚parer les paramŠtres confidentiels du code source.
- Limiter la consultation des journaux d'audit aux administrateurs autoris‚s.

Dans le cadre d'un d‚ploiement r‚el, il sera n‚cessaire de pr‚ciser les finalit‚s du traitement, les dur‚es de conservation, les droits des personnes concern‚es et les mesures de s‚curit‚ applicables. Les formalit‚s ‚ventuellement n‚cessaires auprŠs de la CNDP devront ‚galement ˆtre ‚tudi‚es selon la nature exacte du traitement.

Ces ‚l‚ments permettent de prendre en compte la protection des donn‚es dŠs la conception du systŠme, sans consid‚rer que la seule pr‚sence de m‚canismes techniques garantit … elle seule la conformit‚ juridique.

## 4.9. Conclusion

La s‚curit‚, la gestion des alertes et la journalisation contribuent directement … la fiabilit‚ du systŠme Smart Street Lighting. L'authentification JWT, le hachage des mots de passe et le contr“le des r“les permettent de prot‚ger les fonctionnalit‚s de l'application et de limiter les accŠs non autoris‚s.

En parallŠle, le m‚canisme d'alertes facilite la d‚tection des situations anormales, tandis que les journaux d'audit assurent une meilleure tra‡abilit‚ des op‚rations.

L'ensemble de ces m‚canismes constitue une base de s‚curit‚ adapt‚e au projet. Des v‚rifications et des mesures compl‚mentaires resteront n‚cessaires avant tout d‚ploiement dans un environnement r‚el.