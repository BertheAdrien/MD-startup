# Loomi : documentation fonctionnelle et technique du prototype

> Un objet lumineux affiche la couleur de la tâche ménagère à faire. Une application mobile organise le foyer.
> Démo en ligne : **https://loomi.bertadrien.fr** (page **/demo** : l'appli dans un téléphone et l'objet en 3D, côte à côte).

---

## 1. Le projet en bref

**Le problème.** Dans un foyer, une seule personne porte souvent la « charge mentale » des tâches : elle doit penser à
ce qu'il faut faire, le rappeler aux autres et vérifier que c'est fait. Les applis de to-do existent, mais il faut
penser à les ouvrir.

**Notre idée.** Un objet posé dans la pièce de vie s'allume de la couleur de la tâche à faire : bleu pour la vaisselle,
orange pour les poubelles, etc. Tout le monde la voit en passant, sans ouvrir d'appli. Quand quelqu'un fait la tâche, il
pose sa carte sur l'objet : elle est validée, l'objet passe à la suivante. Quand tout est fait, la lumière devient blanche.

**Hypothèse testée par le MVP.** Un repère visuel partagé à la maison réduit la charge mentale du gérant et pousse
chacun à participer, sans esprit de compétition.

**Ce qu'on a livré.** Un parcours complet, utilisable de bout en bout et en ligne :
- une **application web mobile** (PWA) pour créer le foyer, inviter les membres et régler les tâches ;
- un **serveur** (API + base de données) qui gère plusieurs foyers ;
- l'**objet**, **simulé en 3D** dans le navigateur, faute de matériel reçu à temps.

**Deux engagements tenus tout au long du projet** : l'**accessibilité** (un outil pour tout le foyer doit être
utilisable par tous, y compris les personnes daltoniennes) et l'**éco-conception** (une LED plutôt qu'un écran, une
appli d'environ 275 Ko, aucun service tiers). Ils ont chacun leur section : 4 et 5.

---

## 2. Périmètre du MVP

| Dans le MVP | Laissé de côté exprès |
|---|---|
| Création de foyer sans compte, invitation par QR code | Comptes, mots de passe, récupération d'accès |
| Tâches choisies dans une liste de base (10 tâches) | Tâches entièrement libres |
| Couleur, répétition, pénibilité, points, temps gagné, conseils | Notifications push, rappels |
| Objet simulé en 3D, avec son et annonce vocale | Objet physique (Raspberry Pi + LED) |
| Répartition de la charge par membre | Classement entre membres (retiré volontairement) |
| Mise en ligne automatique (CI/CD) | Tests automatisés, préproduction |
| Mentions légales, déclaration d'accessibilité (à compléter) | Audit d'accessibilité, RGPD complet |

Règle qu'on s'est fixée : **tout ce qui n'est pas montré en démo peut être simplifié ou écrit en dur**. On préfère un
parcours complet à dix écrans à moitié finis.

---

## 3. Documentation fonctionnelle

### 3.1 Les rôles

- **Gérant** : la personne qui crée le foyer. Il ajoute les membres, choisit les tâches et leurs réglages, valide les
  tâches et peut nommer d'autres gérants. Un foyer a toujours au moins un gérant.
- **Membre (acteur)** : il voit les tâches du foyer, leur couleur, qui a fait quoi, les conseils, et sa part de la charge.
  Il valide une tâche **en posant sa carte sur l'objet** (NFC), pas depuis son téléphone.
- **L'objet** : un par foyer. Il affiche une seule tâche à la fois et sert de point de validation.

> **Pourquoi le membre ne valide pas depuis son téléphone ?** Pour que le geste se passe sur l'objet, dans la maison :
> c'est ce qui rend la participation visible et évite de cocher « fait » depuis le canapé. Le gérant peut valider
> depuis l'appli, y compris à la place d'un membre (« Valider… → Léo »).

### 3.2 Parcours principal

1. **Créer le foyer.** Sur l'accueil, le gérant donne un nom au foyer et son prénom. Aucun compte : son téléphone
   reçoit une clé (jeton) qui l'identifie. Un bouton « Essayer avec un foyer de démo » crée un foyer prêt à l'emploi
   (Famille Martin : Claire, Léo, Inès et 5 tâches).
2. **Ajouter les membres.** Pour chaque membre, l'appli génère un **QR code personnel**. Le membre le scanne avec
   l'appareil photo de son téléphone : il rejoint le foyer, sans rien installer ni créer. Si un QR code est perdu ou
   partagé par erreur, le gérant le **régénère** : l'ancien ne marche plus.
3. **Choisir les tâches.** Dans une liste de base (vaisselle, poubelles, linge, aspirateur, lit, table, plantes, chat,
   courses, salle de bain), avec des réglages déjà proposés :
   - **couleur**, parmi 24 couleurs lisibles par les personnes daltoniennes, et jamais deux fois la même dans un foyer ;
   - **répétition** : une seule fois, tous les N jours, ou certains jours de la semaine ;
   - **pénibilité** : facile (×1), moyen (×1,25), difficile (×1,5), qui multiplie les points de base ;
   - **temps gagné** (facultatif) : combien de minutes la tâche prend à celui qui la fait ;
   - **conseils** (facultatif) : par exemple les températures de lavage pour le linge.
4. **L'objet s'allume** sur la première tâche à faire. Les boutons ◀ ▶ font défiler les tâches, le bouton « Annoncer »
   lit la tâche à voix haute.
5. **Valider.** Un membre pose sa carte sur l'objet (dans le simulateur : on choisit qui l'a faite) : flash vert, petit
   son, la tâche sort de la boucle et l'objet passe à la suivante. Le membre gagne ses points.
6. **Tout est fait** : la lumière devient blanche.
7. **Retour des tâches répétitives** : une tâche « tous les jours » faite aujourd'hui revient demain toute seule, une
   tâche « lundi et jeudi » revient le prochain lundi ou jeudi.

### 3.3 Les écrans de l'application

| Écran | Pour qui | Ce qu'on y fait |
|---|---|---|
| Accueil (`/app`) | tous | créer un foyer, essayer le foyer de démo |
| Rejoindre (`/app/rejoindre`) | membre | ouvert par le QR code : enregistre le jeton sur le téléphone |
| Mes tâches (`/app/taches`) | tous | tâches à faire avec leur couleur, la tâche affichée par l'objet, les tâches faites et par qui |
| Conseils d'une tâche (`/app/taches/:id`) | tous | conseils pratiques ; le gérant peut imprimer le QR code de la page pour le coller sur l'appareil (machine à laver…) |
| Tâches du foyer (`/app/gerant`) | gérant | liste des routines et des tâches ponctuelles, ajout, réglages, validation pour un membre |
| Membres (`/app/membres`) | tous / gérant | liste des membres ; le gérant ajoute, affiche le QR code, change le rôle, régénère, retire |
| Qui porte quoi (`/app/stats`) | tous | points du foyer, part de la charge de chacun (en anneau), temps gagné |
| Objet (`/app/objet`) | tous | simulateur 3D de l'objet, avec des commandes classiques en secours |
| Réglages (`/app/parametres`) | tous | thème clair / sombre / automatique, cet appareil (foyer, rôle, déconnexion), pages légales |
| Mentions légales, Accessibilité | tous | informations légales et déclaration d'accessibilité |
| Démo (`/demo`) | jury, testeurs | le téléphone (l'appli en vrai) et l'objet 3D sur la même page, synchronisés |

### 3.4 Points, temps gagné et répartition

- Chaque tâche validée rapporte au membre `points de base × coefficient de pénibilité` (arrondi).
- Si le gérant remet une tâche à faire à la main, la validation est annulée et les points retirés.
- L'écran « Qui porte quoi » montre la **part de la charge** de chacun, pas un classement. On a retiré le classement
  après réflexion : il transforme le foyer en compétition, ce qui va contre l'hypothèse.
- Le **temps gagné** par le gérant est la somme des minutes des tâches faites par les autres : c'est concrètement la
  charge qu'il n'a plus à porter.

### 3.5 Règles de l'objet

- Une seule tâche affichée à la fois, en **lumière fixe** (pas de clignotement ni d'animation).
- La « boucle » contient les tâches à faire du foyer, dans l'ordre. Les tâches faites en sortent.
- Au départ, et quand la tâche affichée est faite ou supprimée, l'objet passe à la **première tâche disponible suivante**.
- ◀ ▶ parcourent la boucle et reviennent au début après la dernière.
- Plus rien à faire : **lumière blanche**.
- Validation : **flash vert** et un carillon.

### 3.6 Accessibilité et sobriété

Deux engagements qui ont guidé toutes nos décisions : voir les sections **4. Accessibilité** et **5. Éco-conception**.

---

## 4. Accessibilité : une appli que tout le foyer peut utiliser

Un outil censé faire participer **tout le foyer** doit être utilisable par tout le monde : enfants, personnes âgées,
personnes daltoniennes, malvoyantes, ou qui ne lisent pas facilement. On en a fait un critère de conception dès le
départ, pas une couche ajoutée à la fin.

### 4.1 Le principe de base : la couleur n'est jamais seule

Le produit repose sur la couleur, ce qui est justement un piège pour l'accessibilité (environ 8 % des hommes sont
daltoniens). On l'a traité à trois niveaux :
- **Palette adaptée au daltonisme** : 24 couleurs seulement (16 + 8 de réserve), tirées des palettes **Okabe-Ito** et
  **Paul Tol**, conçues pour rester distinguables avec les principales formes de daltonisme. Le gérant ne peut pas choisir
  une couleur hors palette.
- **Une couleur par tâche** dans un foyer : le serveur refuse les doublons, il n'y a jamais d'ambiguïté.
- **Toujours un autre canal** : dans l'appli, chaque pastille de couleur est accompagnée du nom de la tâche ; sur l'objet,
  le bouton 🔊 **annonce la tâche à voix haute** (synthèse vocale du navigateur) ; la validation se signale par un
  **flash vert et un son**, pas seulement par la couleur.

### 4.2 Ce qui est en place dans l'application

| Besoin | Ce qu'on a fait |
|---|---|
| Lecteurs d'écran | page déclarée en français (`lang="fr"`), boutons à icône seule avec un libellé (`aria-label`), icônes décoratives masquées (`aria-hidden`) |
| Choix (couleur, pénibilité, thème) | groupes de boutons exposés comme de vrais choix (`role="radiogroup"` / `radio`, `aria-checked`) |
| Graphique de répartition | l'anneau a une **alternative texte** qui donne la part de chacun |
| Navigation au clavier | contour de focus visible sur tous les éléments (`:focus-visible`), éléments natifs (`button`, `a`, `input`) plutôt que des `div` cliquables |
| Mouvement | **aucune animation automatique** (la vue 3D est fixe tant qu'on n'y touche pas) ; les transitions sont coupées si le téléphone demande de réduire les animations (`prefers-reduced-motion`) |
| Confort visuel | thème clair, sombre ou automatique (suit le réglage du téléphone) |
| Charge cognitive | **aucun compte ni mot de passe** : on rejoint le foyer en scannant un QR code ; textes courts, un écran = une action |
| Alternative à la 3D | sous la vue 3D, des **commandes classiques** (boutons ◀ 🔊 ▶ et choix du membre) font tout ce que fait l'objet |
| Temps | aucune action n'est limitée dans le temps |

Le design centralisé (`theme.css`) aide aussi : le contour de focus, les tailles de texte et les couleurs de l'interface
sont réglés en un seul endroit, donc corrigés partout d'un coup.

### 4.3 Déclaration d'accessibilité

L'appli contient une **page Accessibilité** (Réglages → Accessibilité), sur le modèle des déclarations officielles :
- **état de conformité honnête** : « non conforme », puisqu'aucun audit n'a été fait ;
- nos engagements (ceux du tableau ci-dessus) ;
- les **limites connues** : la vue 3D ne se pilote pas au clavier (les commandes classiques, si) ; rejoindre un foyer
  demande un appareil photo pour scanner le QR code ;
- un contact pour signaler un problème, et le recours au Défenseur des droits.

### 4.4 Ce qu'il reste à faire

- Un premier audit, pensé pour un usage **mobile** (lecteur d'écran au doigt, taille du texte, cibles tactiles), a été
  fait et ses points bloquants corrigés : changement de page annoncé, fenêtre « ajouter » modale, erreurs lues à voix
  haute, titres de section, focus visible (`docs/audit-accessibilite-eco.md`).
- Reste un **audit RGAA** complet (référentiel français, basé sur les WCAG niveau AA), avec tests réels au lecteur
  d'écran (VoiceOver, TalkBack).
- Un **autre moyen de rejoindre un foyer** que le QR code (code à saisir ou lien à envoyer).
- Pour l'objet physique : un **signal sonore ou vibrant** optionnel, et des boutons en relief reconnaissables au toucher.

---

## 5. Éco-conception : sobre par construction

Un objet connecté a un coût environnemental : fabrication du matériel, serveurs, données échangées, batterie des
téléphones. Notre parti pris : **faire le moins possible, et seulement ce qui sert**.

### 5.1 Le choix du produit lui-même

- **Une LED plutôt qu'un écran** : l'objet affiche une couleur fixe. Pas d'écran, pas d'animation, pas de vidéo : la
  consommation d'une bande LED est très faible et le matériel visé (Raspberry Pi, voire plus simple) est courant et réparable.
- **Lumière fixe**, sans clignotement ni effet : moins d'énergie, moins de pollution visuelle dans la maison.
- **Pas d'application à télécharger** : une PWA s'ouvre par un lien. Pas de passage par un store, pas de mise à jour de
  plusieurs dizaines de Mo, et elle tourne sur des téléphones anciens.
- **Peu de fonctionnalités, mais utiles** : on a retiré ce qui ne servait pas l'hypothèse (classement, fiches séparées).
  Chaque écran en moins, c'est du code, des données et de l'énergie en moins.

### 5.2 Une application légère

Mesures faites sur le build de production du 10 décembre (poids réellement transféré, compressé) :

| Ressource | Poids |
|---|---|
| Premier affichage de l'appli (HTML, JavaScript, CSS, polices, logo) | **≈ 275 Ko** |
| Première visite complète (avec l'installation du service worker) | ≈ 300 Ko |
| Module 3D (Three.js), téléchargé **uniquement** si on ouvre la page Objet ou Démo | ≈ 140 Ko de plus |
| Rafraîchissement du foyer quand rien n'a changé (réponse « 304 ») | ≈ 0,5 Ko, en-têtes seulement |

Pour comparaison, une page web moyenne pèse plus de 2 Mo. Ce qui permet d'en arriver là :
- **Chargement à la demande** : la 3D, de loin la partie la plus lourde, n'est jamais téléchargée par un membre qui
  regarde seulement ses tâches (ni par le service worker, qui ne précharge que l'appli).
- **Rien en arrière-plan** : quand l'appli n'est pas à l'écran, elle n'interroge plus le serveur ; elle se met à jour dès
  qu'on y revient.
- **Un seul logo téléchargé**, celui du thème affiché.
- **Service worker** (PWA) : les fichiers de l'appli sont gardés sur le téléphone ; aux visites suivantes, seules les
  données changent sur le réseau.
- **Police hébergée chez nous** (Inter, format woff2) et découpée par alphabet : le téléphone ne télécharge que la partie
  latine. Aucun appel à Google Fonts ou à un autre service.
- **Aucun service tiers** : ni traceur, ni outil de statistiques, ni publicité, ni bibliothèque chargée depuis un CDN.
- **Fichiers compressés** (zstd ou gzip) par le serveur web, et **gardés un an** par le navigateur quand leur nom
  change à chaque version.
- **Thème sombre** disponible, moins gourmand sur les écrans OLED de la plupart des téléphones récents.
- **QR codes générés sur le téléphone** : aucune image à stocker ni à transférer.

### 5.3 Un serveur sobre

- **Pas de temps réel** (WebSocket) : l'objet et l'appli posent une petite question au serveur à intervalle régulier.
  Pas de connexion ouverte en permanence, et des réponses de quelques centaines d'octets.
- **SQLite** : la base est un simple fichier, sans serveur de base de données à faire tourner à côté.
- **Pas de tâche planifiée** : le retour des tâches répétitives est calculé au moment des requêtes, le serveur ne
  travaille pas quand personne ne l'utilise.
- **Hébergement mutualisé** : l'appli tourne sur un VPS **déjà utilisé par d'autres projets**, dans deux petits conteneurs
  (images Alpine). Pas de machine dédiée, pas de cloud surdimensionné.
- **Données minimales** : un prénom par membre, ses tâches, l'historique des validations. Pas d'e-mail, pas de photo,
  pas de géolocalisation. Moins de données, c'est aussi moins de stockage et moins de risque.

### 5.4 Ce qu'on améliorerait

On a mesuré nos propres limites :
- La vue 3D recalcule l'image **en continu** tant qu'elle est ouverte (le navigateur la met en pause quand l'onglet est
  caché). Il faudrait ne redessiner que lorsque quelque chose change.
- Au premier plan, l'appli interroge le serveur toutes les 3 à 5 s (utile pour la démo, où l'objet et le téléphone sont
  côte à côte) ; 10 à 15 s suffiraient au quotidien.
- Le logo est une image PNG (≈ 40 Ko) ; en SVG il pèserait quelques Ko. La police italique (≈ 50 Ko) ne sert qu'aux titres.
- Détail et suivi des corrections : `docs/audit-accessibilite-eco.md`.
- Mesurer avec un outil reconnu (**EcoIndex**, Lighthouse) et suivre le **Référentiel général d'écoconception de services
  numériques (RGESN)**.
- Pour l'objet physique : privilégier un microcontrôleur basse consommation (type ESP32) plutôt qu'un Raspberry Pi complet,
  une mise en veille la nuit, et des composants démontables.

---

## 6. Documentation technique

### 6.1 Architecture

![Cartographie technique](cartographie-technique.png)

```
Téléphone (PWA Angular) ──HTTPS──▶ nginx (VPS) ──▶ Caddy ──┬─ fichiers de la PWA
                                                             └─ /api/* ──▶ Backend Node.js ──▶ SQLite
Objet (simulateur 3D, ou plus tard Raspberry Pi) ── interroge GET /api/objet/etat toutes les secondes
```

- **Pas de temps réel** (WebSocket) : l'appli et l'objet interrogent le serveur toutes les 1 à 5 secondes (*polling*).
  C'est largement assez réactif pour des tâches ménagères, et bien plus simple à faire tourner.
- L'objet ne fait que **lire un état** (`id, r, g, b, v`) : n'importe quel matériel capable de faire une requête HTTP
  pourra le remplacer sans toucher au reste.

### 6.2 Choix de la stack

| Brique | Choix | Pourquoi |
|---|---|---|
| Application | **Angular 21** (composants standalone, signals) en **PWA** | testable sur n'importe quel téléphone par un simple lien, sans store ni installation |
| 3D | **Three.js** | modèle de l'objet dessiné en code, chargé seulement sur les pages qui l'affichent |
| QR codes | bibliothèque `qrcode` | génération côté téléphone, rien à stocker |
| Serveur | **Node.js 24 + Express 5 + TypeScript** | même langage que l'appli, peu de code |
| Base | **SQLite** (`node:sqlite`, intégré à Node) | un seul fichier, aucune installation de serveur de base |
| Hébergement | VPS, **Docker Compose** (backend + Caddy), nginx et Let's Encrypt en façade | HTTPS obligatoire pour l'appareil photo et la PWA |
| CI/CD | **GitHub Actions** | chaque push sur `main` est en ligne en quelques minutes |

### 6.3 Le contrat d'API, base du travail à deux

On a écrit **`docs/api.md` avant le code**. Il décrit chaque route, chaque objet JSON et les règles métier (boucle de
l'objet, récurrence, points). Les deux devs ont pu avancer en parallèle (l'un sur l'appli, l'autre sur le serveur et
l'objet) sans s'attendre. Toute modification du contrat est annoncée à l'autre.

Principales routes (détail complet dans `docs/api.md`) :
- publiques : `GET /taches-predefinies`, `POST /foyers` (créer un foyer), `POST /foyers/demo` ;
- membre : `GET /moi`, `POST /taches/{id}/valider`, `GET /objet/etat`, `POST /objet/suivant|precedent|annonce` ;
- gérant : gestion des membres (`/foyer/membres…`) et des tâches (`POST /foyer/taches`, `PATCH|DELETE /taches/{id}`,
  `POST /taches/{id}/remettre`).

### 6.4 Identification sans compte

- Chaque membre a un **jeton** aléatoire, contenu dans son QR code sous la forme `https://…/app/rejoindre#<jeton>`.
  Le `#` garde le jeton côté téléphone : il n'apparaît pas dans les journaux du serveur web.
- Le téléphone garde le jeton (localStorage) et l'envoie dans l'en-tête **`X-Membre`** à chaque requête.
- Le serveur retrouve le membre, et donc son foyer : un membre ne peut agir que sur **son** foyer.
  `401` si le jeton est inconnu (par exemple régénéré), `403` si l'action est réservée au gérant.
- Limite assumée : le jeton est une clé. Qui l'a agit comme le membre. Les vrais comptes viendront plus tard, et un
  compte pourra simplement être relié à un ou plusieurs membres.

### 6.5 Le serveur (`backend/`)

- `index.ts` : les routes Express, la vérification des données reçues et des droits.
- `db.ts` : la base SQLite et toute la logique métier (boucle de l'objet, validation, points).
- `recurrence.ts` : calcul du jour où une tâche faite redevient à faire.
- `donnees.ts` : la liste de base des tâches (couleur, points, pénibilité, conseils suggérés) et les coefficients.

**Modèle de données** (4 tables) :

| Table | Contenu |
|---|---|
| `foyer` | nom, tâche affichée par l'objet, compteur de validations `v` (déclenche le flash vert) |
| `membre` | prénom, rôle (gérant / acteur), jeton |
| `tache` | tâche de base d'origine, couleur, répétition, minutes, points, pénibilité, conseils, statut, prochaine date |
| `validation` | historique : qui a fait quelle tâche, quand, pour combien de points et de minutes |

Points notables :
- **Pas de tâche planifiée (cron)** : avant chaque requête, le serveur remet à faire les tâches dont la date de retour est
  passée. Rien à surveiller en production.
- **Migrations au démarrage** : le serveur ajoute lui-même les colonnes manquantes. La base de production a gardé ses
  données à chaque évolution.
- Les points sont **recalculés depuis l'historique** des validations : annuler une validation retire exactement ce qui
  avait été gagné.

### 6.6 L'application (`pwa/`)

- **Pages** dans `pwa/src/app/pages/`, **composants réutilisables** dans `pwa/src/app/ui/` (en-tête, ligne de tâche,
  QR code, réglages d'une tâche, anneau de répartition…).
- **Un seul fichier d'appels au serveur** (`api.ts`), avec `fetch` et les types du contrat.
- **Signals** Angular pour tout l'état : l'appli est *zoneless*, l'écran se met à jour dès qu'une donnée change.
- `suivreFoyer()` : recharge le foyer à intervalle régulier. Chaque écran se met donc à jour quand un autre téléphone
  ou l'objet change quelque chose.
- **Design centralisé** : toutes les couleurs, polices, tailles et arrondis sont des variables dans `theme.css` ; le nom
  du produit est dans `marque.ts`. Quand la charte graphique définitive arrive, on la change en un seul endroit. La page
  `/design` montre tous les composants.
- **Thème** clair / sombre / automatique, retenu sur le téléphone.

### 6.7 Le simulateur de l'objet

- `objet3d/scene-objet.ts` : l'objet dessiné en code avec Three.js d'après les rendus 3D de la DA, façon photo produit
  (studio, ombres douces). Un anneau posé sur la tranche : coque avant blanche, dos en tissu gris, et entre les deux une
  bande lumineuse de la couleur de la tâche, qui éclaire aussi l'intérieur du trou. Sur la face avant, une platine avec le
  lecteur NFC et une **jauge de 6 points verts** (part des tâches faites) ; sur le dessus, les boutons ◀ 🔊 ▶.
- On tourne autour de l'objet à la souris ou au doigt. On valide en touchant la carte d'un membre, posée devant l'objet :
  elle se redresse et passe devant le lecteur NFC.
- Changement de couleur en fondu, flash vert et **carillon** (Web Audio) à chaque validation, **annonce vocale** avec la
  synthèse vocale du navigateur.
- La page `/demo` affiche l'appli dans un cadre de téléphone (taille réelle, réduite à l'écran) à côté de l'objet. Les
  deux partagent le même jeton : une action dans le téléphone se voit sur l'objet, et inversement.
- Three.js n'est chargé que sur les pages Objet et Démo : le reste de l'appli reste léger.

### 6.8 Déploiement

À chaque push sur `main`, GitHub Actions :
1. vérifie les types du serveur et construit l'appli (aussi sur les pull requests) ;
2. envoie le projet sur le VPS et relance les conteneurs avec Docker Compose ;
3. vérifie que l'API répond en ligne.

En production, Caddy sert l'appli et transmet `/api/*` au serveur ; la base SQLite est dans un volume Docker, conservée
d'un déploiement à l'autre. Détails : `docs/deploiement.md`.

### 6.9 Sécurité

- **Aucun secret dans le code** (règle de l'entreprise) : la clé de déploiement et l'adresse du serveur sont dans les
  secrets GitHub ; la configuration locale est dans des fichiers `.env` ignorés par git, avec un `.env.example` versionné.
- Droits vérifiés **côté serveur** à chaque requête (membre du foyer, gérant), jamais seulement dans l'appli.
- Données reçues contrôlées (longueurs, bornes des nombres, couleurs, doublons).
- HTTPS en production. Seul le port local du conteneur web est ouvert, derrière nginx.
- Données personnelles réduites au minimum : un prénom par membre, aucun e-mail, aucun traceur.

---

## 7. Limites connues

- **Objet physique absent** : simulé en 3D. Le contrat `GET /objet/etat` est prêt pour un Raspberry Pi avec une bande LED.
- **Pas de tests automatisés** : vérifications à la main et en `curl`, et vérification des types en CI.
- **Pas de comptes** : un QR code perdu se régénère, mais un téléphone perdu donne accès au foyer jusqu'à la régénération.
- **SQLite et polling** : parfait pour une démo et quelques foyers, à revoir pour beaucoup d'utilisateurs.
- **Informations légales** à compléter (éditeur, hébergeur, contact) avant une ouverture publique.
- **Charte graphique** provisoire : la vraie direction artistique s'appliquera via `theme.css`.

## 8. Ce qu'on a appris

- **Couper est le plus dur.** On a retiré des choses qui marchaient (classement, validation par les membres depuis leur
  téléphone, fiches d'information séparées) parce qu'elles allaient contre l'idée du produit.
- **Un imprévu ne bloque pas un MVP.** Sans matériel, le simulateur 3D a permis de tester toute l'expérience, et il sert
  de support de démo.
- **Écrire le contrat d'API d'abord** a permis de développer à deux sans se bloquer.
- **Mettre en ligne tôt** (déploiement automatique dès les premiers jours) a permis de tester sur de vrais téléphones.

## 9. Et après ?

Si l'hypothèse tient, on repart sur un vrai produit : application **React Native**, base **PostgreSQL**, vrais
**comptes**, **tests unitaires** et **CI/CD complète** (tests avant fusion, préproduction), et le **vrai objet**
(Raspberry Pi, bande LED, lecteur NFC).

---

## Landing page

*À compléter : URL, calls to action testés et chiffres obtenus.*

## Tests utilisateurs

*À compléter : protocole (nombre de testeurs, scénarios), résultats, analyse et décisions.*
