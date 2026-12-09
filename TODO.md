# TODO

Démo : **vendredi 11 décembre 2026, 12 h**. Production : https://loomi.bertadrien.fr

## Changement de plan (8 décembre)

- **Pas d'objet physique** : faute de matériel, l'objet est **uniquement le simulateur 3D** (`/objet`). L'étape 8 de CLAUDE.md (Raspberry Pi / Arduino) est abandonnée.
- Priorités : landing page, maquette modulaire (charte graphique à venir), tests utilisateurs, puis comptes.

Légende : 🔴 avant la démo · 🟡 après la démo, avant les tests utilisateurs · ⚪ plus tard

---

## 1. Fondations du design (préalable à tout le reste) 🔴

But : quand la charte graphique arrive, on ne modifie **qu'un seul fichier**.

- [x] Créer `pwa/src/theme.css` avec des **design tokens** en variables CSS :
  couleurs (`--couleur-primaire`, `--couleur-fond`, `--couleur-texte`…), polices, tailles de texte,
  espacements, arrondis, ombres. Valeurs neutres provisoires.
- [x] Remplacer toutes les valeurs en dur de `styles.css` et des composants par ces variables.
- [x] Composants réutilisables : classes CSS (bouton, carte, étiquette…) + `ui/` (logo, pastille, ligne de tâche).
- [x] Page `/design` : aperçu de tous les tokens et composants, pour vérifier la charte d'un coup d'œil.
- [x] Logo dans `public/logo.svg` (provisoire), nom et slogan dans `src/app/marque.ts`.
- [x] Simulateur 3D : fond de scène et LED éteinte via les tokens (le décor bois/mur reste dans le code 3D).

## 2. Landing page 🔴

- [x] L'application passe sous `/app` (`/` redirige vers `/app` en attendant la landing).
- [ ] Route `/` = landing page **(attend les wireframes validés)**.
- [ ] Construite en **sections indépendantes** (un composant par section), réordonnables sans toucher au reste :
  - [ ] Hero : accroche + appel à l'action « Essayer la démo »
  - [ ] Le problème (la charge mentale des tâches ménagères)
  - [ ] Comment ça marche (3 étapes : je crée le foyer → l'objet affiche la tâche → je badge quand c'est fait)
  - [ ] L'objet en 3D (aperçu interactif ou capture du simulateur)
  - [ ] Pour qui (gérant / membres)
  - [ ] Appel à l'action final + formulaire « Être prévenu » (optionnel)
  - [ ] Pied de page
- [ ] Textes regroupés dans un seul fichier pour pouvoir les retravailler sans toucher au code.
- [ ] Responsive mobile d'abord (la démo se fera probablement sur téléphone).

## 3. Démo de vendredi 🔴

- [ ] `docs/demo.md` : qui lance quoi, URL, créer un foyer de démo neuf (bouton dans l'app), scénario minute par minute.
- [ ] Parcours à répéter : landing → créer le foyer → ajouter des tâches → objet 3D (◀ ▶, annonce) → badge NFC → vue membres.
- [ ] Plan de secours : capture vidéo du parcours, au cas où le WiFi de la salle lâche.
- [ ] Configurer les secrets GitHub (voir `docs/deploiement.md`) pour que chaque push sur `main` se déploie tout seul.

## 4. Tests utilisateurs 🟡

**Problème actuel** : le backend ne gère **qu'un seul foyer**. Deux testeurs en même temps s'écraseraient mutuellement.
Il faut donc le multi-foyer **avant** les tests, même sans vrais comptes.

### 4a. Technique
- [x] **Multi-foyer + QR code personnel par membre** (jeton, pas de compte) — fait le 9 déc.
  - Le gérant crée le foyer, choisit les tâches de base (couleur, répétition, temps gagné facultatif, points), ajoute les membres → un QR code chacun.
  - Tous les endpoints sont rattachés à un foyer. ⚠️ Changement de contrat `docs/api.md` à annoncer à l'autre dev.
  - L'objet 3D est relié au foyer : il utilise le jeton du téléphone qui l'ouvre. Tests en parallèle = foyers séparés.
  - Historique des validations en base (table `validation`) : exploitable pour l'analyse des tests.
- [x] Plusieurs gérants possibles : un gérant nomme un membre gérant ou lui retire le rôle (il en reste toujours un).
- [x] Chaque testeur part d'un foyer vierge, ou pré-rempli (« Essayer avec un foyer de démo »).
- [x] Points et temps gagné par tâche, visibles par chacun sur sa page (gérant compris), bouton « C'est fait ! ».
  Classement retiré pour l'instant (composant `ui/classement.ts` gardé pour plus tard).
- [x] Couleurs des tâches : 24 couleurs adaptées au daltonisme (16 + 8 de réserve) (`pwa/src/app/couleurs.ts`), plus de sélecteur libre,
  une couleur ne peut servir qu'à une tâche par foyer (grisée dans la PWA, refusée par le backend).
- [ ] Mesures simples, sans outil tiers au début : journaliser côté backend les actions clés
  (foyer créé, tâche ajoutée, tâche validée, changement de tâche sur l'objet) avec horodatage, pour mesurer temps et réussite.
- [ ] Bouton « Donner mon avis » qui ouvre un formulaire (Google Forms / Tally) dans un nouvel onglet.

### 4b. Protocole
- [ ] Définir 3 à 5 hypothèses à vérifier (ex. « un gérant crée son foyer en moins de 2 min sans aide »).
- [ ] Rédiger 4 ou 5 scénarios de test (créer le foyer, ajouter une tâche récurrente, valider une tâche, retrouver qui a fait quoi…).
- [ ] Recruter 5 à 8 testeurs : mix gérants (parents, colocataires « organisateurs ») et membres.
- [ ] Questionnaire après test : facilité (échelle SUS ou notes de 1 à 5), compréhension de l'objet, envie de l'utiliser.
- [ ] Grille d'observation : où ça bloque, temps par scénario, commentaires à voix haute.
- [ ] Consentement et RGPD : informer les testeurs, ne collecter que le nécessaire, supprimer les données après l'étude.
- [ ] Synthèse : `docs/tests-utilisateurs.md` (résultats + décisions).

## 5. Système de comptes ⚪

À faire **après** le multi-foyer, une fois les tests lancés (le code d'invitation suffit pour tester).

- [ ] Choisir la méthode d'authentification :
  - **lien magique par e-mail** (pas de mot de passe à gérer, recommandé), ou
  - e-mail + mot de passe (hash bcrypt/argon2), ou
  - service externe (Supabase Auth, Clerk…) pour aller plus vite.
- [ ] Session : cookie `httpOnly` + `Secure` (on est en HTTPS en production).
- [ ] Un compte peut appartenir à plusieurs foyers, avec un rôle par foyer (gérant / acteur).
- [ ] Invitation d'un membre par lien ; un membre sans compte (enfant) reste possible, géré par le gérant.
- [ ] Secrets (clé de session, SMTP) uniquement dans `.env` sur le VPS et dans les secrets GitHub, **jamais dans le code**.
- [ ] RGPD : suppression du compte et export des données.

## 6. Ménage dans le projet ⚪

- [ ] Mettre à jour `CLAUDE.md` (plus d'objet physique, nouvelles routes, multi-foyer).
- [ ] Supprimer le dossier `/objet` des docs s'il n'est plus prévu.
- [ ] Versionner le croquis `image.png` dans `docs/` si on veut le garder.
