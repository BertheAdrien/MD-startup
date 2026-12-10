# 7. mémo technique

Rédigé par : Saïd · Relu par : Prénom · Version : v1 · Date : 10/12

Une PWA, un serveur Node.js et SQLite suffisent jusqu'à quelques centaines de foyers.

## 7.1 objectifs de l'application

- Aujourd'hui, valider l'usage : savoir si les foyers adoptent l'objet et si la participation augmente.
- Collecter des données d'usage : qui fait quelle tâche, quand, à quel rythme. C'est la mesure de notre hypothèse.
- Demain, vendre l'objet : l'application est son compagnon, c'est l'objet qui sera vendu.

Loomi n'est pas un réseau social. **Chaque foyer est privé**, sans communauté entre foyers.

## 7.2 objectifs quantitatifs

Un foyer égale un objet vendu. Ces paliers sont des hypothèses de travail pour dimensionner l'infrastructure ; l'objectif de ventes sera fixé dans le business plan.

| Palier | Foyers (nb) | Requêtes des objets (nb/s) | Ce qu'il faut |
|---|---|---|---|
| Tests | 10 | 10 | L'infrastructure actuelle |
| Pilote | 100 | 100 | L'infrastructure actuelle |
| Lancement | 1 000 | 1 000 | Interroger toutes les 5 s, ou passer au temps réel |
| Croissance | 10 000 | 10 000 | Temps réel (MQTT), PostgreSQL, plusieurs serveurs |

Figure 1 — paliers de dimensionnement. Source : calcul équipe Loomi d'après le contrat d'API, 2026.

Chaque objet demande son état au serveur toutes les secondes, soit **86 400 requêtes par jour et par foyer** (Source : contrat d'API Loomi, 2026). L'application n'est ouverte que quelques minutes par jour : son trafic est faible à côté.

## 7.3 périmètre du projet

| Question | MVP | Plus tard |
|---|---|---|
| Multilingue | Non, français uniquement | Anglais si lancement hors de France |
| Supports | Navigateur du téléphone (iPhone, Android), tablette, ordinateur | Application installable (React Native) |
| Paiement | Aucun | Boutique pour vendre l'objet (Stripe ou Shopify) |
| Géolocalisation | Non, inutile | Non |
| Création de compte | Non : QR code personnel par membre | Connexion par lien envoyé par e-mail |
| Notifications push | Non : c'est l'objet qui rappelle | Rappels doux, au choix du foyer |
| Mode hors connexion | La PWA s'ouvre, les données demandent le réseau | L'objet garde la dernière tâche si le WiFi coupe |

Figure 2 — périmètre fonctionnel, MVP et suite. Source : équipe Loomi, 2026.

## 7.4 description fonctionnelle

### A arborescence

| Page | Pour qui | Contenu |
|---|---|---|
| /demo | jury, testeurs | la PWA dans un téléphone et l'objet 3D, côte à côte |
| /app | tous | créer un foyer, essayer le foyer de démo |
| /app/rejoindre | membres | ouverte par le QR code personnel |
| /app/taches | tous | tâches du foyer : couleur, statut, qui a fait quoi |
| /app/gerant | gérant | ajout et réglages des tâches |
| /app/membres | tous, gérant | membres, QR codes et rôles |
| /app/stats | tous | qui porte quoi : part de chacun, temps gagné |
| /app/objet | tous | simulateur 3D de l'objet |
| /app/parametres | tous | thème, appareil, mentions légales |

Figure 3 — arborescence de la PWA Loomi. Source : prototype Loomi, 2026.

### B back-office

Pas de back-office pour le MVP : le gérant gère tout depuis la PWA.

Plus tard, l'équipe Luminésens aura besoin d'un outil interne de support :

- retrouver un foyer ;
- réassocier un objet ;
- suivre l'état des objets en ligne ;
- consulter des statistiques d'usage anonymes.
- gérer les utilisateurs

## 7.5 description technique

### A hébergement

Un VPS existant, avec Docker Compose (serveur Node.js et Caddy) derrière nginx, en HTTPS. **Le HTTPS est obligatoire** pour l'appareil photo, qui sert à scanner les QR codes.

La mise en ligne est automatique (GitHub Actions) à chaque modification. Aucun secret n'est écrit dans le code.

### B gestion de la data

- Collecte : nom du foyer, prénom des membres, tâches et réglages, historique des validations. Aucun e-mail, aucun traceur.
- Traitement : points, part de la charge de chacun, temps gagné, date de retour des tâches répétitives.
- Stockage : une base SQLite sur le serveur, conservée d'une mise en ligne à l'autre.
- Données tierces ou open data : aucune.

### C API

**On a créé notre propre API**, décrite dans un contrat écrit avant le code. Les deux développeurs ont ainsi avancé en parallèle.

L'objet ne fait que lire un état très léger : la couleur de la tâche courante. N'importe quel matériel capable d'appeler une adresse web pourra le remplacer.

API existantes utilisées, intégrées au navigateur et gratuites :

- synthèse vocale, pour annoncer la tâche ;
- Web Audio, pour le son de validation ;
- appareil photo, pour scanner le QR code.

Plus tard : un service d'envoi d'e-mails pour la connexion, et le paiement.

## 7.6 solutions envisagées

Nos critères : tester sur n'importe quel téléphone par un simple lien, aller vite à deux, coût proche de zéro, garder la maîtrise des données, pouvoir changer d'objet sans tout refaire.

| Besoin | Options étudiées | Retenu pour le MVP | Pourquoi |
|---|---|---|---|
| Application | PWA, React Native, Flutter, no-code | PWA Angular | Un lien suffit, pas de store, un seul code pour iPhone et Android |
| Serveur | Node.js + Express, Firebase, Supabase | Node.js + Express | Même langage que la PWA, règles de l'objet faciles à écrire |
| Base de données | SQLite, PostgreSQL, Firestore | SQLite | Un fichier, rien à installer, suffisant pour quelques centaines de foyers |
| Échanges avec l'objet | Interrogation régulière, WebSocket, MQTT | Interrogation régulière | Le plus simple, assez réactif pour des tâches ménagères |
| Hébergement | VPS, Render ou Vercel, AWS ou GCP | VPS existant | Déjà payé, données conservées, contrôle complet |
| Objet | Simulateur 3D, Raspberry Pi, ESP32 | Simulateur 3D | Matériel non reçu, le simulateur suffit à tester l'expérience |

Figure 4 — synthèse des solutions étudiées. Source : équipe Loomi, 2026.

## 7.7 conclusion et choix technologiques

Pour le MVP et les tests, **on garde la stack actuelle** : Angular en PWA, Node.js, SQLite et un VPS. Elle est en ligne, ne coûte presque rien et tient jusqu'à quelques centaines de foyers.

Si l'hypothèse est validée :

- application React Native et vrais comptes, connexion par e-mail ;
- base PostgreSQL et communication temps réel avec les objets (MQTT) ;
- tests automatisés et préproduction ;
- le vrai objet : Raspberry Pi pour le prototype, puis une carte moins chère (ESP32) pour la série.

## Sources

- Luminésens, contrat d'API Loomi (docs/api.md), 2026
- Luminésens, prototype Loomi, 2026 — https://loomi.bertadrien.fr/demo
- Loomi application mobile : https://loomi.bertadrien.fr

## À vérifier avant envoi

☐ titres numérotés (7. / 7.1 / A) et en minuscules
☐ chaque chiffre sourcé, chaque visuel légendé
☐ vocabulaire commun respecté
☐ aucune mise en forme manuelle
