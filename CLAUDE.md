# MDS-startup : objet connecté pour les tâches ménagères

Prototype pour une démo le **vendredi 11 décembre 2026 à 12 h**. 2 devs. **Plan en cours et priorités : `TODO.md`.** On vise un parcours qui marche de bout en bout, pas un produit : tout ce qui n'est pas montré en démo peut être mocké ou en dur.

## Produit

Un objet connecté (Raspberry Pi + bande LED, matériel pas encore choisi) affiche la couleur de la tâche ménagère courante. Une PWA permet :
- **Gérant** (celui qui crée le foyer) : créer le foyer, ajouter les membres, choisir des tâches dans une liste prédéfinie, associer une couleur à chaque tâche, voir qui a fait quoi.
- **Acteurs** (membres) : voir les tâches du jour avec leur couleur et leur statut (à faire / faite, par qui).
- **Simulateur de l'objet** : boutons « Précédent » / « Suivant » (la LED change de couleur), « Annoncer » (lecture via `speechSynthesis`), « Scan NFC » simulé (on choisit un membre, la tâche courante est validée par lui).

Règles de l'objet : lumière statique sur la tâche courante ; au départ, c'est la première tâche disponible. Les tâches faites sortent de la boucle et ne s'affichent plus. Tout est fait = lumière blanche. Détails dans `docs/api.md`.

Plusieurs foyers, **pas de compte** : le gérant crée son foyer, choisit les tâches dans la liste de base (couleur, répétition, temps gagné facultatif, points), puis ajoute les membres. Chaque membre reçoit un **QR code personnel** (jeton) : en le scannant, son téléphone rejoint le foyer. L'objet est relié au foyer. Points et classement par membre. Pas de backoffice.

## Stack et structure

```
/pwa       Angular (composants standalone) + @angular/pwa
/backend   Node.js 24 + Express + TypeScript, SQLite via node:sqlite (fichier .db local)
/objet     code de l'objet (Raspberry Pi, langage à choisir), interroge GET /objet/etat
/docs      api.md (contrat d'API), demo.md (scénario de démo)
```

Flux : PWA → backend ← l'objet interroge `GET /objet/etat` toutes les 1 à 2 s (polling, pas de WebSocket).

**`docs/api.md` est la référence commune.** Toute modification du contrat doit être signalée explicitement à l'autre dev.

## Répartition

- Dev A : PWA
- Dev B : backend + objet

Branches (à créer quand on en aura besoin) : `main` (socle commun), `pwa`, `backend-objet`.

## Lancer chaque partie

```bash
# Backend (port 3000), Node 22.5+ (node:sqlite)
cd backend && cp .env.example .env && npm install && npm run dev

# PWA Angular 21 (port 4200, accessible depuis le téléphone sur le réseau local)
cd pwa && npm install && npm start
# puis ouvrir http://<IP-du-PC>:4200/app sur le téléphone

# Foyer de démo pré-rempli (bouton « Essayer avec un foyer de démo » dans l'app)
curl -X POST http://localhost:3000/foyers/demo
```

## Déploiement

CI/CD GitHub Actions → VPS (Docker Compose : backend + Caddy en HTTPS, PWA servie avec le backend derrière `/api`). Détails et configuration : `docs/deploiement.md`.

## Contraintes

- **Aucun secret dans le code** (règle de l'entreprise). Identifiants WiFi, URL du backend, etc. vont dans des fichiers ignorés par git (`.env`, `secrets.*`), avec un fichier `*.example` versionné.
- CORS ouvert sur le backend (proto en réseau local).
- La PWA doit marcher dans le navigateur du téléphone, en HTTP sur le réseau local, sans installation (le service worker ne s'enregistre pas en HTTP sur une IP : c'est normal).
- L'URL du backend est configurable dans la PWA (`pwa/src/environments/environment.ts`). Vide par défaut = même machine que la PWA, port 3000.
- PWA : composants standalone avec signals (Angular 21 est zoneless : tout état modifié après un `await` doit être un signal). Appels backend dans `pwa/src/app/api.ts` (fetch, pas de mocks), pages dans `pwa/src/app/pages/`, styles globaux dans `pwa/src/styles.css`.
- **Design** : toutes les couleurs, polices, tailles, espacements et arrondis viennent des variables de `pwa/src/theme.css` (aucune valeur en dur ailleurs). Charte : maquette `docs/maquettes/pwa/loomi-ecrans.html` (référence pour le visuel uniquement, pas pour les fonctionnalités). Nom du produit dans `pwa/src/app/marque.ts`, logo dans `pwa/public/logo.png` (provisoire), composants de base dans `pwa/src/app/ui/` (en-tête, icônes…). Aperçu : page `/design`.
- Simulateur 3D : `pwa/src/app/objet3d/scene-objet.ts` (Three.js, modèle dessiné en code d'après les rendus 3D de la DA : anneau, bande lumineuse, jauge de 6 points, boutons ◀ 🔊 ▶ sur le dessus), page `/objet` chargée à la demande. Commandes classiques en secours sous la vue 3D.
- Plan B si l'objet n'a pas de WiFi : le simulateur envoie la couleur en USB via Web Serial (Chrome, uniquement sur `localhost` ou en HTTPS). Optionnel, plus tard.
- Code lisible, peu d'abstractions : c'est un proto.

## Étapes

1. Monorepo + `docs/api.md` + `CLAUDE.md`
2. Backend complet avec données de démo, testable en `curl`
3. PWA : structure, routing, service d'API sur mocks
4. PWA : parcours gérant
5. PWA : vue acteurs
6. PWA : simulateur de l'objet
7. PWA branchée sur le vrai backend
8. ~~Objet physique~~ : abandonné faute de matériel (8 déc.), l'objet est le simulateur 3D
9. `docs/demo.md` : lancement le jour J et scénario minute par minute

On s'arrête à la fin de chaque étape pour tester.
