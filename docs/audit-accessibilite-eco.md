# Audit accessibilité et éco-conception : application mobile Loomi

> **Périmètre** : l'application mobile uniquement (pages `/app/…` : accueil, création du foyer, rejoindre, mes tâches,
> conseils, tâches du foyer, édition d'une tâche, membres, QR code, stats, réglages, pages légales).
> **Hors périmètre** : le simulateur 3D (`/app/objet`) et la page `/demo`.
> **Date** : 10 décembre 2026, sur la version en ligne (https://loomi.bertadrien.fr) et le code de `main`.
> **Méthode** : relecture du code des écrans, calcul des contrastes du thème (formule WCAG), mesures du build de
> production et des en-têtes HTTP du site en ligne. Pas de test avec un vrai lecteur d'écran (VoiceOver, TalkBack) :
> c'est la prochaine étape à prévoir.
> **Référentiels** : WCAG 2.2 niveau AA (base du RGAA) ; RGESN (référentiel général d'écoconception de services numériques).

---

## Synthèse

| | Points forts | À corriger en priorité |
|---|---|---|
| **Accessibilité** | Texte très lisible (contraste 17:1), tailles en `rem` et zoom autorisé, zones tactiles de 44 px, boutons à icône étiquetés, navigation avec `aria-current`, `prefers-reduced-motion` respecté, la couleur n'est jamais seule | Contour de focus trop pâle en mode clair, messages d'erreur non annoncés, feuille « ajouter » sans gestion du focus, titres de section qui ne sont pas des titres, alternative du QR code qui lit le jeton secret |
| **Éco-conception** | Aucun service tiers, application web sans installation, API compressée et qui répond « 304 inchangé », service worker | Le service worker télécharge le module 3D (≈ 117 Ko) pour **tous** les utilisateurs, deux logos PNG trop lourds chargés sur chaque page, interrogation du serveur toutes les 3 s même en arrière-plan |

**Verdict** : une bonne base, avec des choix structurants justes (pas de compte, couleur doublée de texte, pas de tiers).
Une dizaine de corrections ciblées, presque toutes en CSS ou en quelques lignes, suffiraient à lever les problèmes
bloquants. Aucune ne demande de revoir l'architecture.

---

## 1. Accessibilité

### 1.1 Ce qui est conforme

| Critère (WCAG 2.2) | Constat |
|---|---|
| 1.4.3 Contraste du texte | Texte principal **17,2:1** (clair) et **16,4:1** (sombre). Texte discret **5,4:1** sur blanc, 4,9:1 sur pêche, 4,5:1 sur pêche foncée, 8,2:1 en sombre. Bouton principal 17,2:1, bouton orange 8,5:1. Succès 5,4:1, erreur 5,6:1. |
| 1.4.4 Agrandissement du texte | Tailles de texte en `rem` : elles suivent la taille de police réglée sur le téléphone. |
| 1.4.10 Reflow / zoom | Pas de `user-scalable=no` : on peut zoomer. Mise en page sur une colonne de 480 px max. |
| 2.5.8 Taille des cibles | Variable `--taille-cible: 44px` appliquée aux boutons, liens de liste, petits boutons et à la barre de navigation. Pastilles de couleur : 36 × 44 px (au-dessus du minimum AA de 24 px). |
| 1.4.1 Utilisation de la couleur | Chaque tâche a son nom à côté de sa pastille ; une tâche faite affiche « Faite par … à … » ; la tâche affichée par l'objet porte l'étiquette « Sur l'objet ». La palette de 24 couleurs est adaptée au daltonisme. |
| 2.4.2 Titre de page | Chaque route a un titre (`title` du routeur) : « Accueil », « Membres », « Qui porte quoi »… |
| 3.1.1 Langue | `<html lang="fr">`. |
| 4.1.2 Nom, rôle, valeur | Boutons à icône seule étiquetés (`aria-label`) ; choix exposés en `radiogroup` / `radio` avec `aria-checked` ; bouton « + » avec `aria-expanded` ; liens de navigation avec `aria-current="page"`. |
| 1.3.1 Structure | Zones `header`, `main` et `nav` (étiquetée « Navigation ») ; un `h1` par page via `ui-entete` ; champs de formulaire dans des `label`. |
| 2.3.3 / préférence de mouvement | Transitions coupées avec `prefers-reduced-motion`, y compris la feuille « ajouter ». |
| Graphique « Qui porte quoi » | Le camembert a une alternative texte (`role="img"` + `aria-label` avec la part de chacun) et une zone `aria-live` pour le détail. |

### 1.2 Problèmes relevés

Gravité : 🔴 bloquant pour certains utilisateurs · 🟠 gênant · 🟡 amélioration.

| # | Gravité | Problème | Critère | Où | Correction proposée |
|---|---|---|---|---|---|
| A1 | 🔴 | **Contour de focus trop pâle en mode clair** : orange `#fba246` sur blanc = **2,0:1** (il faut 3:1). Pour les champs, le contour est même supprimé (`outline: none`) et remplacé par une bordure orange aussi peu visible. Un utilisateur au clavier ne voit pas où il est. | 2.4.7, 1.4.11, 2.4.13 | `theme.css` (`--contour-focus`), `styles.css` l. 476-481 | En clair, contour **noir** (`--couleur-texte`, 17:1) ou orange foncé, 2 px avec décalage ; garder l'orange en sombre (9,2:1). Ne plus retirer l'`outline` des champs. |
| A2 | 🔴 | **Messages d'erreur non annoncés** : les erreurs (`<p class="erreur">`) apparaissent sans `role="alert"` ni `aria-live`. Un utilisateur de lecteur d'écran ne sait pas que son action a échoué (ex. « couleur déjà utilisée »). | 4.1.3 | Toutes les pages (`class="erreur"`) | Ajouter `role="alert"` sur les messages d'erreur ; `role="status"` sur les confirmations. |
| A3 | 🔴 | **Feuille « ajouter » (dialogue) sans gestion du focus** : à l'ouverture le focus reste sur le bouton « + », la touche Échap ne la ferme pas, le reste de la page reste accessible derrière, et le focus ne revient pas au bouton à la fermeture. | 2.1.2, 2.4.3, 4.1.2 | `app.ts` (`.feuille`) | `aria-modal="true"`, focus sur le premier choix à l'ouverture, fermeture avec Échap, focus rendu au « + » à la fermeture. Plus simple : utiliser l'élément natif `<dialog>` avec `showModal()`, qui fait tout cela. |
| A4 | 🟠 | **Le QR code est décrit par son lien complet**, jeton compris (`alt="QR code : https://…/rejoindre#<jeton>"`). Le lecteur d'écran épelle une longue suite de caractères sans intérêt, et lit à voix haute une clé secrète. | 1.1.1 | `ui/qr-code.ts` | Alternative courte et utile : « QR code d'invitation de Léo » ; garder le lien dans un bouton « Copier le lien ». |
| A5 | 🟠 | **Titres de section qui n'en sont pas** : « Routines », « Ponctuelles », « Fréquence », « Part de la charge »… sont des `div.label`. Un utilisateur de lecteur d'écran ne peut pas sauter de section en section. | 1.3.1, 2.4.6 | `.label` dans les pages et `ui/reglages-tache.ts` | Passer ces intitulés en `<h2>` (le style ne change pas). |
| A6 | 🟠 | **Pas de titre `h1` sur l'accueil** : la page commence par le logo puis un `h3`. | 1.3.1 | `pages/accueil.ts` | Un `h1` (« Loomi », éventuellement masqué visuellement si le logo le remplace) et le `h3` en `h2`. |
| A7 | 🟠 | **Changement de page non annoncé** : à chaque navigation, Angular change le contenu sans déplacer le focus ; le lecteur d'écran reste sur l'ancien lien. | 2.4.3 | `app.ts` | Après chaque `NavigationEnd`, placer le focus sur le `h1` de la page (`tabindex="-1"`). |
| A8 | 🟠 | **Bouton grisé sans explication** : « Ajouter la tâche » / « Enregistrer » restent désactivés tant que le formulaire est invalide (couleur prise, aucun jour choisi…), sans dire pourquoi. | 3.3.1, 3.3.3 | `pages/tache-edition.ts`, `ui/reglages-tache.ts` | Laisser le bouton actif et afficher le message précis au clic, ou afficher la raison sous le bouton. |
| A9 | 🟡 | **Groupes de choix (« radio ») sans flèches clavier** : on passe d'une option à l'autre avec Tab (une étape par option, 24 pour les couleurs) au lieu des flèches attendues pour un groupe radio. | 2.1.1 (bonne pratique ARIA) | Fréquence, difficulté, couleurs, thème | Navigation aux flèches avec un seul arrêt Tab par groupe, ou de vrais `<input type="radio">` stylés. |
| A10 | 🟡 | **Contours des champs presque invisibles** : champ pêche sur fond blanc = **1,1:1** ; bord des cartes 1,25:1. Les champs se repèrent grâce à leur libellé, mais une personne malvoyante distingue mal leur zone. | 1.4.11 | `theme.css` | Bordure d'au moins 3:1 sur les champs (`#8a7d72` par exemple), ou fond plus contrasté. |
| A11 | 🟡 | **Champ « Prénom » du membre sans libellé visible** (seulement un texte indicatif, qui disparaît à la saisie ; le libellé n'existe que pour le lecteur d'écran). Texte indicatif à 3,6:1 sur pêche. | 3.3.2 | `pages/membres.ts`, `pages/creer-foyer.ts` | Libellé visible au-dessus du champ, comme pour les autres formulaires. |
| A12 | 🟡 | **Titres en italique minuscule** : choix de charte, mais l'italique est moins lisible pour les personnes dyslexiques ou malvoyantes, surtout sur les titres longs. | Bonne pratique | `theme.css` (`--style-titre`) | Le garder pour les titres courts ; proposer un réglage « texte simplifié » plus tard. |

---

## 2. Éco-conception

### 2.1 Mesures

Poids réellement transféré (compressé), mesuré sur le build de production du 10 décembre et les en-têtes du site en ligne.

| Ressource | Poids | Remarque |
|---|---|---|
| HTML | 2 Ko | |
| JavaScript de l'appli (2 fichiers) | 105 Ko | 37 + 68 Ko |
| CSS | 6 Ko | |
| Police Inter, droite | 48 Ko | sous-ensemble latin seulement ✔ |
| Police Inter, **italique** | 52 Ko | uniquement pour les titres |
| Logo clair **et** logo sombre (PNG) | **98 Ko** | les deux sont téléchargés, un seul est affiché |
| **Premier affichage d'une page** | **≈ 310 Ko** | |
| Service worker, à l'installation | ≈ 140 Ko de plus | dont le **module 3D (117 Ko)** |
| **Première visite complète** | **≈ 450 Ko** | une dizaine de requêtes à l'affichage, autant en arrière-plan |
| Visites suivantes | ≈ 0 Ko de fichiers | tout est dans le cache du service worker ✔ |
| Rafraîchissement des données | ≈ 0,5 Ko par requête | le serveur répond « 304 inchangé » sans contenu quand rien n'a bougé ✔ ; 3 Ko (≈ 1 Ko compressé) sinon |

> La documentation du projet (`docs/rendu-mvp.md`, § 5.2) annonçait ≈ 220 Ko : ce chiffre date d'avant l'ajout de la
> police italique et du logo sombre. **À mettre à jour** avec les chiffres ci-dessus, ou après les corrections E1 à E3.

### 2.2 Ce qui est bien fait

- **Aucun service tiers** : ni traceur, ni statistiques, ni publicité, ni CDN, ni Google Fonts. Tout vient de notre serveur.
- **Application web**, sans store ni téléchargement de plusieurs dizaines de Mo, utilisable sur des téléphones anciens.
- **API sobre** : réponses JSON de 3 Ko maximum, compressées (gzip), et revalidées par ETag : quand rien n'a changé, le
  serveur répond « 304 » sans renvoyer les données.
- **Pas de temps réel** (WebSocket) ni de serveur de base de données : SQLite, deux petits conteneurs sur un VPS partagé.
- **Police découpée par alphabet** : seul le sous-ensemble latin est téléchargé.
- **Fichiers en cache** grâce au service worker : une visite suivante ne retélécharge rien.
- **Mode sombre** disponible (moins de consommation sur les écrans OLED).
- **Données minimales** : un prénom par membre, pas d'e-mail ni de photo.

### 2.3 Problèmes relevés

| # | Impact | Problème | Où | Correction proposée | Gain estimé |
|---|---|---|---|---|---|
| E1 | 🔴 | **Le service worker précharge le module 3D pour tout le monde** (groupe `app` en `prefetch` sur `/*.js`) : 117 Ko compressés, 555 Ko de JavaScript à stocker, même pour un membre qui n'ouvrira jamais la page Objet. | `pwa/ngsw-config.json` | Précharger seulement `main` et les fichiers initiaux ; mettre les autres morceaux (`chunk-*.js`) dans un groupe `lazy`. | **−117 Ko** à l'installation (−26 %) |
| E2 | 🔴 | **Deux logos PNG téléchargés sur chaque page** : le clair et le sombre (un des deux est masqué en CSS, mais le navigateur télécharge les deux). Chacun fait 520 px de large pour être affiché sur 28 px de haut dans l'en-tête. | `ui/logo.ts`, `public/logo*.png` | Un seul logo en **SVG** (quelques Ko, net à toutes les tailles, couleur adaptable au thème en CSS) ; à défaut, `<picture>` avec `prefers-color-scheme` et des PNG à la bonne taille. | **≈ −90 Ko** par premier affichage (−30 %) |
| E3 | 🟠 | **Rafraîchissement toutes les 3 s**, et il continue quand l'appli est en arrière-plan. Sur « Mes tâches » et « Tâches du foyer » : 1 200 requêtes par heure et par téléphone. Même légères (304), elles réveillent la radio du téléphone (batterie) et le serveur. | `foyer-courant.ts`, `polling.ts`, pages | Arrêter le rafraîchissement quand la page est cachée (`visibilitychange`) et recharger dès qu'elle revient au premier plan ; passer à 10-15 s (le changement de couleur de l'objet n'a pas besoin d'être instantané sur le téléphone). | **−70 à −90 %** de requêtes |
| E4 | 🟡 | **Police italique séparée (52 Ko)** utilisée seulement pour les titres. | `angular.json` | Italique synthétique (`font-synthesis`) pour les titres, ou titres en droit. | −52 Ko |
| E5 | 🟡 | **Pas d'en-tête de cache sur les fichiers** (`Cache-Control` absent) : sans le service worker (HTTP sur le réseau local, ou navigateur qui l'a vidé), chaque visite revalide tous les fichiers. Les noms de fichiers changent à chaque version, ils peuvent être gardés un an. | `deploy/Caddyfile` | `Cache-Control: public, max-age=31536000, immutable` sur `*.js`, `*.css`, `media/*` ; `no-cache` sur `index.html` et `ngsw.json`. | moins de requêtes |
| E6 | 🟡 | **API : pas de `Cache-Control` ni `Vary: X-Membre`**. Tout fonctionne aujourd'hui (chaque réponse est revalidée), mais c'est implicite. | `backend/src/index.ts` | `Cache-Control: private, no-cache` et `Vary: X-Membre` sur les routes du membre. | robustesse |
| E7 | 🟡 | **Compression gzip seulement** ; Brotli ou zstd compressent 15 à 20 % de mieux le JavaScript et le CSS. | `deploy/Caddyfile` | `encode zstd gzip` (Caddy) ou fichiers précompressés au build. | ≈ −15 Ko |
| E8 | 🟡 | **Icônes d'application en 384 et 512 px** agrandies depuis un logo de 180 px : 250 Ko d'icônes au total, téléchargées seulement à l'installation, mais lourdes pour leur netteté. | `public/icons` | Les regénérer depuis un logo vectoriel et les optimiser (oxipng). | ≈ −150 Ko à l'installation |

### 2.4 Projection après corrections E1 à E4

| | Aujourd'hui | Après E1 à E4 |
|---|---|---|
| Premier affichage | ≈ 310 Ko | **≈ 170 Ko** |
| Première visite complète | ≈ 450 Ko | **≈ 200 Ko** |
| Requêtes de rafraîchissement par heure d'utilisation | 1 200 | **≈ 240** (15 s), 0 en arrière-plan |

---

## 3. Plan d'action

Par ordre de rapport bénéfice / effort.

| Ordre | Action | Type | Effort |
|---|---|---|---|
| 1 | A1 : contour de focus visible en mode clair, sans le retirer des champs | Accessibilité | 10 min (CSS) |
| 2 | E1 : ne plus précharger le module 3D dans le service worker | Éco | 10 min (config) |
| 3 | A2 : `role="alert"` sur les erreurs | Accessibilité | 15 min |
| 4 | E3 : pause du rafraîchissement en arrière-plan, intervalle 10-15 s | Éco | 30 min |
| 5 | A4 : alternative courte du QR code | Accessibilité | 5 min |
| 6 | E2 : un seul logo, en SVG | Éco | 30 min (+ logo vectoriel de la DA) |
| 7 | A5, A6 : vrais titres de section, `h1` sur l'accueil | Accessibilité | 30 min |
| 8 | A3 : feuille « ajouter » en `<dialog>` natif | Accessibilité | 45 min |
| 9 | A7, A8 : focus au changement de page, raisons des boutons grisés | Accessibilité | 1 h |
| 10 | E4 à E8, A9 à A12 | Les deux | au fil de l'eau |

**Ensuite** : un test réel au lecteur d'écran (VoiceOver sur iPhone, TalkBack sur Android) sur le parcours
« rejoindre le foyer → voir ses tâches », une mesure **EcoIndex** et **Lighthouse** des pages principales, et la mise à
jour de la déclaration d'accessibilité de l'appli avec les résultats.
