# Audit accessibilité et éco-conception : application mobile Loomi

> **Périmètre** : l'application mobile uniquement (pages `/app/…` : accueil, création du foyer, rejoindre, mes tâches,
> conseils, tâches du foyer, édition d'une tâche, membres, QR code, stats, réglages, pages légales).
> **Hors périmètre** : le simulateur 3D (`/app/objet`) et la page `/demo`.
> **Date** : 10 décembre 2026, sur la version en ligne (https://loomi.bertadrien.fr) et le code de `main`.
> **Méthode** : relecture du code des écrans, calcul des contrastes du thème (formule WCAG), mesures du build de
> production et des en-têtes HTTP du site en ligne. Pas de test avec un vrai lecteur d'écran (VoiceOver, TalkBack) :
> c'est la prochaine étape à prévoir.
> **Référentiels** : WCAG 2.2 niveau AA (base du RGAA) ; RGESN (référentiel général d'écoconception de services numériques).
>
> **Mise à jour du 10 décembre (après-midi)** : les corrections prioritaires ont été faites. Chaque problème porte
> son état : ✅ corrigé, ⏳ à faire.

## Lecture « mobile d'abord »

Loomi est une application **mobile** : on l'utilise au doigt, sur un téléphone, souvent d'une main. L'accessibilité
n'y pose pas les mêmes questions que sur un site consulté à la souris et au clavier :

- **Le lecteur d'écran se pilote au doigt** (VoiceOver sur iPhone, TalkBack sur Android) : on glisse d'un élément au
  suivant, on navigue par titres avec le rotor. Ce qui compte : que chaque élément ait un nom, que les titres
  structurent la page, que les changements (erreur, nouvelle page, fenêtre qui s'ouvre) soient **annoncés**, et que le
  lecteur ne se « perde » pas derrière une fenêtre.
- **Le zoom et la taille du texte** réglés dans le téléphone doivent être respectés : beaucoup de personnes
  malvoyantes agrandissent le texte plutôt que d'utiliser un lecteur d'écran.
- **Les cibles tactiles** doivent être assez grandes (44 px recommandés par Apple, 48 dp par Android).
- **Le clavier** compte moins (clavier Bluetooth, contrôle de sélection, accès par contacteur), mais le focus doit
  rester visible pour ces usages.
- **La batterie et les données mobiles** font partie de l'expérience : l'éco-conception y est directement ressentie.

Les gravités ci-dessous tiennent compte de ce contexte.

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

| # | Gravité / état | Problème | Critère | Où | Correction proposée |
|---|---|---|---|---|---|
| A1 | 🟠 ✅ | **Contour de focus trop pâle en mode clair** : orange `#fba246` sur blanc = **2,0:1** (il faut 3:1). Pour les champs, le contour est même supprimé (`outline: none`) et remplacé par une bordure orange aussi peu visible. Un utilisateur au clavier ne voit pas où il est. | 2.4.7, 1.4.11, 2.4.13 | `theme.css` (`--contour-focus`), `styles.css` l. 476-481 | En clair, contour **noir** (`--couleur-texte`, 17:1) ou orange foncé, 2 px avec décalage ; garder l'orange en sombre (9,2:1). Ne plus retirer l'`outline` des champs. |
| A2 | 🔴 ✅ | **Messages d'erreur non annoncés** : les erreurs (`<p class="erreur">`) apparaissent sans `role="alert"` ni `aria-live`. Un utilisateur de lecteur d'écran ne sait pas que son action a échoué (ex. « couleur déjà utilisée »). | 4.1.3 | Toutes les pages (`class="erreur"`) | Ajouter `role="alert"` sur les messages d'erreur ; `role="status"` sur les confirmations. |
| A3 | 🔴 ✅ | **Feuille « ajouter » (dialogue) sans gestion du focus** : à l'ouverture le focus reste sur le bouton « + », la touche Échap ne la ferme pas, le reste de la page reste accessible derrière, et le focus ne revient pas au bouton à la fermeture. | 2.1.2, 2.4.3, 4.1.2 | `app.ts` (`.feuille`) | `aria-modal="true"`, focus sur le premier choix à l'ouverture, fermeture avec Échap, focus rendu au « + » à la fermeture. Plus simple : utiliser l'élément natif `<dialog>` avec `showModal()`, qui fait tout cela. |
| A4 | 🟠 ✅ | **Le QR code est décrit par son lien complet**, jeton compris (`alt="QR code : https://…/rejoindre#<jeton>"`). Le lecteur d'écran épelle une longue suite de caractères sans intérêt, et lit à voix haute une clé secrète. | 1.1.1 | `ui/qr-code.ts` | Alternative courte et utile : « QR code d'invitation de Léo » ; garder le lien dans un bouton « Copier le lien ». |
| A5 | 🟠 ✅ | **Titres de section qui n'en sont pas** : « Routines », « Ponctuelles », « Fréquence », « Part de la charge »… sont des `div.label`. Un utilisateur de lecteur d'écran ne peut pas sauter de section en section. | 1.3.1, 2.4.6 | `.label` dans les pages et `ui/reglages-tache.ts` | Passer ces intitulés en `<h2>` (le style ne change pas). |
| A6 | 🟠 ✅ | **Pas de titre `h1` sur l'accueil** : la page commence par le logo puis un `h3`. | 1.3.1 | `pages/accueil.ts` | Un `h1` (« Loomi », éventuellement masqué visuellement si le logo le remplace) et le `h3` en `h2`. |
| A7 | 🔴 ✅ | **Changement de page non annoncé** : à chaque navigation, Angular change le contenu sans déplacer le focus ; le lecteur d'écran reste sur l'ancien lien. | 2.4.3 | `app.ts` | Après chaque `NavigationEnd`, placer le focus sur le `h1` de la page (`tabindex="-1"`). |
| A8 | 🟠 ⏳ | **Bouton grisé sans explication** : « Ajouter la tâche » / « Enregistrer » restent désactivés tant que le formulaire est invalide (couleur prise, aucun jour choisi…), sans dire pourquoi. | 3.3.1, 3.3.3 | `pages/tache-edition.ts`, `ui/reglages-tache.ts` | Laisser le bouton actif et afficher le message précis au clic, ou afficher la raison sous le bouton. |
| A9 | 🟡 ⏳ | **Groupes de choix (« radio ») sans flèches clavier** : on passe d'une option à l'autre avec Tab (une étape par option, 24 pour les couleurs) au lieu des flèches attendues pour un groupe radio. | 2.1.1 (bonne pratique ARIA) | Fréquence, difficulté, couleurs, thème | Navigation aux flèches avec un seul arrêt Tab par groupe, ou de vrais `<input type="radio">` stylés. |
| A10 | 🟡 ⏳ | **Contours des champs presque invisibles** : champ pêche sur fond blanc = **1,1:1** ; bord des cartes 1,25:1. Les champs se repèrent grâce à leur libellé, mais une personne malvoyante distingue mal leur zone. | 1.4.11 | `theme.css` | Bordure d'au moins 3:1 sur les champs (`#8a7d72` par exemple), ou fond plus contrasté. |
| A11 | 🟡 ⏳ | **Champ « Prénom » du membre sans libellé visible** (seulement un texte indicatif, qui disparaît à la saisie ; le libellé n'existe que pour le lecteur d'écran). Texte indicatif à 3,6:1 sur pêche. | 3.3.2 | `pages/membres.ts`, `pages/creer-foyer.ts` | Libellé visible au-dessus du champ, comme pour les autres formulaires. |
| A12 | 🟡 ⏳ | **Titres en italique minuscule** : choix de charte, mais l'italique est moins lisible pour les personnes dyslexiques ou malvoyantes, surtout sur les titres longs. | Bonne pratique | `theme.css` (`--style-titre`) | Le garder pour les titres courts ; proposer un réglage « texte simplifié » plus tard. |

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

| # | Impact / état | Problème | Où | Correction proposée | Gain estimé |
|---|---|---|---|---|---|
| E1 | 🔴 ✅ | **Le service worker précharge le module 3D pour tout le monde** (groupe `app` en `prefetch` sur `/*.js`) : 117 Ko compressés, 555 Ko de JavaScript à stocker, même pour un membre qui n'ouvrira jamais la page Objet. | `pwa/ngsw-config.json` | Précharger seulement `main` et les fichiers initiaux ; mettre les autres morceaux (`chunk-*.js`) dans un groupe `lazy`. | **−117 Ko** à l'installation (−26 %) |
| E2 | 🔴 ✅ (en partie) | **Deux logos PNG téléchargés sur chaque page** : le clair et le sombre (un des deux est masqué en CSS, mais le navigateur télécharge les deux). Chacun fait 520 px de large pour être affiché sur 28 px de haut dans l'en-tête. | `ui/logo.ts`, `public/logo*.png` | Un seul logo en **SVG** (quelques Ko, net à toutes les tailles, couleur adaptable au thème en CSS) ; à défaut, `<picture>` avec `prefers-color-scheme` et des PNG à la bonne taille. | **≈ −90 Ko** par premier affichage (−30 %) |
| E3 | 🔴 ✅ (en partie) | **Rafraîchissement toutes les 3 s**, et il continue quand l'appli est en arrière-plan. Sur « Mes tâches » et « Tâches du foyer » : 1 200 requêtes par heure et par téléphone. Même légères (304), elles réveillent la radio du téléphone (batterie) et le serveur. | `foyer-courant.ts`, `polling.ts`, pages | Arrêter le rafraîchissement quand la page est cachée (`visibilitychange`) et recharger dès qu'elle revient au premier plan ; passer à 10-15 s (le changement de couleur de l'objet n'a pas besoin d'être instantané sur le téléphone). | **−70 à −90 %** de requêtes |
| E4 | 🟡 ⏳ | **Police italique séparée (52 Ko)** utilisée seulement pour les titres. | `angular.json` | Italique synthétique (`font-synthesis`) pour les titres, ou titres en droit. | −52 Ko |
| E5 | 🟡 ✅ | **Pas d'en-tête de cache sur les fichiers** (`Cache-Control` absent) : sans le service worker (HTTP sur le réseau local, ou navigateur qui l'a vidé), chaque visite revalide tous les fichiers. Les noms de fichiers changent à chaque version, ils peuvent être gardés un an. | `deploy/Caddyfile` | `Cache-Control: public, max-age=31536000, immutable` sur `*.js`, `*.css`, `media/*` ; `no-cache` sur `index.html` et `ngsw.json`. | moins de requêtes |
| E6 | 🟡 ✅ | **API : pas de `Cache-Control` ni `Vary: X-Membre`**. Tout fonctionne aujourd'hui (chaque réponse est revalidée), mais c'est implicite. | `backend/src/index.ts` | `Cache-Control: private, no-cache` et `Vary: X-Membre` sur les routes du membre. | robustesse |
| E7 | 🟡 ✅ | **Compression gzip seulement** ; Brotli ou zstd compressent 15 à 20 % de mieux le JavaScript et le CSS. | `deploy/Caddyfile` | `encode zstd gzip` (Caddy) ou fichiers précompressés au build. | ≈ −15 Ko |
| E8 | 🟡 ⏳ | **Icônes d'application en 384 et 512 px** agrandies depuis un logo de 180 px : 250 Ko d'icônes au total, téléchargées seulement à l'installation, mais lourdes pour leur netteté. | `public/icons` | Les regénérer depuis un logo vectoriel et les optimiser (oxipng). | ≈ −150 Ko à l'installation |

### 2.4 Avant / après les corrections

Mesuré sur le build de production (fichiers compressés en gzip niveau 9 ; le serveur utilise maintenant zstd, un peu
plus efficace).

| | Avant | Après | Si on fait aussi E2 (SVG) et E4 |
|---|---|---|---|
| Premier affichage (mode clair) | ≈ 330 Ko | **≈ 275 Ko** | ≈ 180 Ko |
| Première visite complète (avec le service worker) | ≈ 495 Ko | **≈ 300 Ko** (−40 %) | ≈ 205 Ko |
| Rafraîchissement quand l'appli est en arrière-plan | toutes les 3 à 5 s | **aucun** | |
| Visites suivantes | ≈ 0 Ko de fichiers | ≈ 0 Ko, même sans service worker (cache d'un an) | |

---

## 3. Ce qui a été corrigé (10 décembre)

**Accessibilité (lecteur d'écran mobile en priorité)**
- **A7** À chaque changement de page, le lecteur d'écran est placé sur le titre de la nouvelle page, qui est donc annoncé (`app.ts`, `ui/entete.ts`).
- **A3** La feuille « ajouter » est une vraie fenêtre modale : `aria-modal`, le reste de la page devient inerte (VoiceOver et TalkBack ne lisent plus derrière), le focus entre dans la feuille, Échap la ferme, le focus revient sur « + ».
- **A2** Les 14 messages d'erreur ont `role="alert"` : ils sont lus dès qu'ils apparaissent.
- **A5, A6** Les 23 intitulés de section sont exposés comme titres de niveau 2 (navigation au rotor) ; l'accueil a un `h1` (le logo, dont le texte est « Loomi »).
- **A4** Le QR code est décrit par une phrase courte (« QR code personnel de Léo pour rejoindre le foyer ») au lieu du lien avec le jeton.
- **A1** Contour de focus noir en mode clair (17:1), orange en sombre (9:1) ; il n'est plus retiré des champs.

**Éco-conception**
- **E1** Le service worker ne précharge plus que l'appli ; le module 3D n'est téléchargé que si on ouvre la page Objet (−141 Ko).
- **E2** Un seul logo dans la page selon le thème : le navigateur ne télécharge plus les deux (−43 à −55 Ko). Le passage au SVG attend un logo vectoriel de la DA.
- **E3** Plus aucune requête quand l'appli est en arrière-plan (écran éteint, autre appli) ; rechargement immédiat au retour. Les intervalles (3 à 5 s au premier plan) sont gardés pour la démo, où l'objet et le téléphone sont côte à côte.
- **E5, E7** Fichiers versionnés gardés un an par le navigateur ; compression zstd en plus de gzip (`deploy/Caddyfile`).
- **E6** API : `Cache-Control: private, no-cache` et `Vary: X-Membre` (`backend/src/index.ts`). Pas de changement du contrat d'API.

## 4. Plan d'action restant

Par ordre de rapport bénéfice / effort.

| Ordre | Action | Type | Effort |
|---|---|---|---|
| 1 | A8 : dire pourquoi « Ajouter la tâche » est grisé (couleur prise, aucun jour choisi…) | Accessibilité | 30 min |
| 2 | E2 : logo en SVG (dès que la DA fournit le fichier vectoriel), E8 : icônes regénérées depuis ce SVG | Éco | 30 min |
| 3 | E4 : titres sans police italique dédiée (décision de DA) | Éco | 10 min |
| 4 | A10, A11 : bordure des champs à 3:1, libellé visible sur le champ « Prénom » | Accessibilité | 30 min (impact visuel à valider avec la DA) |
| 5 | E3 : espacer le rafraîchissement au premier plan (10-15 s) hors démo | Éco | 15 min |
| 6 | A9, A12 | Accessibilité | au fil de l'eau (peu d'impact sur mobile : on navigue au doigt) |

**Ensuite, et c'est le plus important** : un test réel au lecteur d'écran (VoiceOver sur iPhone, TalkBack sur Android) sur le parcours
« rejoindre le foyer → voir ses tâches », une mesure **EcoIndex** et **Lighthouse** des pages principales, et la mise à
jour de la déclaration d'accessibilité de l'appli avec les résultats.
