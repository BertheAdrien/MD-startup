# Contrat d'API

Référence commune entre la PWA (Dev A), le backend et l'objet (Dev B).
**Toute modification de ce fichier doit être annoncée à l'autre dev.**

> **v2 (9 décembre) : multi-foyer avec QR codes.** Plusieurs foyers coexistent. Chaque membre a un **jeton**
> (dans son QR code) qui l'identifie : envoyé dans l'en-tête `X-Membre`. Plus de `membreId` dans les corps
> (sauf pour valider à la place de quelqu'un). `POST /foyer` et `POST /reset` sont supprimés ;
> nouvelles routes `/foyers`, `/foyers/demo`, `/moi`, `/foyer/membres…` (dont `PATCH` pour nommer d'autres gérants), `PATCH /taches/{id}`.
> Les tâches ont un temps gagné (`minutes`, facultatif) et des `points` ; les membres, leurs totaux.
>
> **v2.1 (9 décembre, après-midi)** : les tâches ont une `difficulte` (`facile` ×1 / `moyen` ×1,25 / `difficile` ×1,5,
> défaut `moyen`) qui multiplie leurs `points` de base → `pointsGagnes`. Les tâches de base ont une `difficulteSuggeree`. Nouvelles **fiches d'info** du foyer (conseils + QR code à coller) :
> routes `/foyer/fiches` et `/fiches/{id}`. 3 fiches de base sont créées avec chaque foyer.

- Base URL : `http://<IP-du-PC>:3000` en local, `https://loomi.bertadrien.fr/api` en production.
- Format : JSON, UTF-8. CORS ouvert.
- Erreurs : code HTTP 4xx + corps `{ "erreur": "message lisible" }`.

## Identification (pas de compte)

- Le gérant crée le foyer : il reçoit son **jeton**. Il ajoute les membres : chacun reçoit un jeton.
- Le QR code d'un membre contient le lien `https://<site>/app/rejoindre#<jeton>`. En le scannant, son téléphone
  enregistre le jeton (le `#` évite qu'il passe dans les journaux du serveur web).
- Toutes les routes sauf `GET /taches-predefinies`, `POST /foyers` et `POST /foyers/demo` exigent l'en-tête
  **`X-Membre: <jeton>`**. Elles agissent sur le foyer de ce membre, et uniquement lui.
- **401** : en-tête absent, ou jeton inconnu (par exemple régénéré par le gérant).
- **403** : action réservée au gérant.
- Le jeton est une clé : quiconque l'a agit comme ce membre. Le gérant peut le régénérer.
- Comptes (plus tard) : un compte sera relié à un ou plusieurs membres ; ce contrat reste valable.

## Modèles

```ts
type Couleur = { r: number; g: number; b: number }   // 0..255

type Membre = {
  id: number
  nom: string
  role: "gerant" | "acteur"          // gerant = celui qui crée et gère le foyer
  points: number                     // total des points gagnés
  minutes: number                    // total du temps gagné (minutes)
  nbTaches: number                   // nombre de tâches validées
  jeton?: string                     // présent UNIQUEMENT quand c'est le gérant qui lit (pour afficher les QR codes)
}

type TachePredefinie = {
  id: string                         // ex. "vaisselle"
  nom: string                        // ex. "Faire la vaisselle"
  couleurSuggeree: Couleur
  minutesSuggerees: number
  pointsSuggeres: number
  difficulteSuggeree: Difficulte
}

type Tache = {
  id: number
  predefinieId: string
  nom: string
  couleur: Couleur
  recurrence: Recurrence
  minutes: number | null             // temps gagné quand quelqu'un la fait (facultatif)
  points: number                     // points de base
  difficulte: Difficulte             // pénibilité : facile ×1, moyen ×1,25, difficile ×1,5
  pointsGagnes: number               // round(points × coefficient) : ce que gagne celui qui la fait
  statut: "a_faire" | "faite"
  faitePar: number | null            // id du membre qui a validé
  faiteA: string | null              // date ISO 8601
  prochaineLe: string | null         // "AAAA-MM-JJ" : jour où la tâche faite redevient à faire (null sinon)
}

type Recurrence =
  | { type: "aucune" }                          // une seule fois
  | { type: "intervalle"; nbJours: number }     // tous les N jours (1..365), 1 = tous les jours
  | { type: "semaine"; jours: number[] }        // jours de la semaine, 1 = lundi … 7 = dimanche

type Foyer = {
  id: number
  nom: string
  membres: Membre[]
  taches: Tache[]                    // triées par id
  tacheCouranteId: number | null     // tâche affichée par l'objet, null si tout est fait
}

type Difficulte = "facile" | "moyen" | "difficile"

type Fiche = { id: number; titre: string; predefinieId: string | null; conseils: string[] }
// fiche de conseils du foyer ; predefinieId = tâche de base liée (lien « Conseils » sur cette tâche)

type Session = { jeton: string; foyer: Foyer }   // réponse de création de foyer

type EtatObjet = { id: number | null; r: number; g: number; b: number; v: number }
```

## Couleurs

- **Une couleur = une tâche** dans un foyer : le backend refuse un doublon (409).
- La PWA ne propose que 24 couleurs adaptées au daltonisme (16 + 8 de réserve) (Okabe-Ito + Paul Tol, `pwa/src/app/couleurs.ts`).
  Les couleurs suggérées des tâches de base en font partie et sont toutes différentes.

## Points et temps gagné

- À chaque validation, le membre qui a fait la tâche gagne ses `pointsGagnes` (points de base × coefficient de difficulté,
  arrondi) et ses `minutes` (historique en base). Coefficients : `backend/src/donnees.ts` (`COEF_DIFFICULTE`).
- Le gérant qui remet une tâche à faire **à la main** annule cette validation (points retirés).
- Une tâche répétitive qui revient toute seule garde les points déjà gagnés.
- Côté PWA, « temps gagné par le gérant » = somme des `minutes` des autres membres.

## Tâches répétitives

Une tâche faite redevient `a_faire` le jour `prochaineLe` (jours calendaires, fuseau du serveur) :
- `{ "type": "intervalle", "nbJours": 3 }` : 3 jours après le jour de validation. Faite le mardi 8 → revient le vendredi 11.
- `{ "type": "semaine", "jours": [1, 4] }` : le prochain lundi ou jeudi après le jour de validation. Faite le mardi 8 → revient le jeudi 10.
- `{ "type": "aucune" }` : elle reste faite jusqu'à ce que le gérant la remette à faire.

Une tâche ajoutée est à faire tout de suite. Pas de tâche planifiée : le backend vérifie avant chaque requête.

## Règles de l'objet

Chaque foyer a son objet (aujourd'hui le simulateur 3D, ouvert depuis le téléphone d'un membre : il utilise son jeton).
- L'objet affiche **une seule tâche à la fois**, en lumière statique : la tâche courante.
- **Boucle** = les tâches `a_faire` du foyer, triées par `id`. Les tâches faites sortent de la boucle.
- Au départ, et chaque fois que la tâche courante sort de la boucle, la tâche courante devient **la première tâche disponible** après elle (en bouclant).
- `suivant` / `precedent` se déplacent dans la boucle et bouclent aux extrémités.
- Plus de tâche à faire : `tacheCouranteId = null`, objet **éteint** (`r=g=b=0`).
- `v` augmente de 1 à chaque validation (flash vert).

---

## Routes publiques

### `GET /taches-predefinies`

Liste de base dans laquelle le gérant choisit les tâches du foyer.

**200**
```json
[
  { "id": "vaisselle", "nom": "Faire la vaisselle", "couleurSuggeree": { "r": 0, "g": 114, "b": 178 },
    "minutesSuggerees": 15, "pointsSuggeres": 10, "difficulteSuggeree": "moyen" },
  …
]
```
Ids : `vaisselle`, `poubelles`, `linge`, `aspirateur`, `lit`, `table`, `plantes`, `chat`, `courses`, `sdb`.

### `POST /foyers`

Crée un nouveau foyer et son gérant (n'affecte pas les autres foyers).

**Requête**
```json
{ "nom": "Coloc du 3e", "gerant": "Claire" }
```

**201** : `Session`. Le `jeton` est celui du gérant : la PWA l'enregistre, l'appareil devient le sien.
```json
{ "jeton": "Qf3…", "foyer": { "id": 7, "nom": "Coloc du 3e", "membres": [ { "id": 12, "nom": "Claire", "role": "gerant",
  "points": 0, "minutes": 0, "nbTaches": 0, "jeton": "Qf3…" } ], "taches": [], "tacheCouranteId": null } }
```
**400** : nom ou prénom manquant.

### `POST /foyers/demo`

Crée un **nouveau** foyer pré-rempli (un par testeur) : « Famille Martin », Claire (gérante, jeton renvoyé),
Léo et Inès (acteurs), 5 tâches : vaisselle (tous les jours), poubelles (lundi et jeudi), linge (une fois),
aspirateur (tous les 3 jours), lit (tous les jours), avec temps et points suggérés.

Pas de corps. **201** : `Session`.

## Routes du membre (en-tête `X-Membre` obligatoire)

### `GET /moi`

**200** : `{ "membre": Membre, "foyer": Foyer }`. Appelé par la PWA au démarrage et en polling.

### `GET /foyer`

**200** : le `Foyer` du membre.

### `POST /foyer/membres` (gérant)

**Requête** : `{ "nom": "Tim" }` (`"role": "gerant"` possible, `"acteur"` par défaut).
**201** : le `Membre` créé, avec son `jeton` (pour le QR code).

### `PATCH /foyer/membres/{id}` (gérant)

Change le rôle d'un membre : `{ "role": "gerant" }` pour le nommer gérant, `{ "role": "acteur" }` pour le lui retirer
(y compris à soi-même). Un foyer peut avoir plusieurs gérants. **200** : le `Membre`.
**409** : ce serait le dernier gérant du foyer.

### `POST /foyer/membres/{id}/regenerer` (gérant)

Nouveau jeton : l'ancien QR code ne fonctionne plus (401). **200** : le `Membre` avec son nouveau `jeton`.

### `DELETE /foyer/membres/{id}` (gérant)

**204**. **409** si le gérant essaie de se retirer lui-même. Ses points restent dans l'historique.

### `POST /foyer/taches` (gérant)

Ajoute une tâche de la liste de base au foyer.

**Requête**
```json
{ "predefinieId": "aspirateur", "couleur": { "r": 255, "g": 0, "b": 60 },
  "recurrence": { "type": "intervalle", "nbJours": 3 }, "minutes": 25, "points": 20, "difficulte": "difficile" }
```
`recurrence` (défaut `aucune`), `minutes` (défaut `null`, sinon 1..600), `points` (défaut 0, 0..1000)
et `difficulte` (défaut `moyen`) sont facultatifs.

**201** : la `Tache`. **400** : données invalides. **409** : tâche déjà dans le foyer, ou **couleur déjà utilisée** par une autre tâche du foyer.

### `PATCH /taches/{id}` (gérant)

Modifie les réglages d'une tâche. Corps : n'importe lesquels de `couleur`, `recurrence`, `minutes` (`null` pour l'effacer), `points`, `difficulte`.
**200** : la `Tache`. **409** : couleur déjà utilisée par une autre tâche du foyer.

### `DELETE /taches/{id}` (gérant)

Retire la tâche du foyer. Si l'objet l'affichait, il passe à la suivante. **204**.

### `POST /taches/{id}/valider`

La tâche passe à `faite`, sort de la boucle, `v` augmente, le membre gagne ses points.

**Requête** : `{ "membreId": 3 }` = qui l'a faite (carte NFC posée sur l'objet, ou le gérant qui valide pour quelqu'un).
Corps vide `{}` = le membre connecté l'a faite : **réservé au gérant** (bouton « C'est fait ! »), **403** pour un acteur,
qui valide en passant sa carte sur l'objet.

**200** : la `Tache`. **404** : tâche ou membre inconnu dans ce foyer. **409** : déjà faite.

### `POST /taches/{id}/remettre` (gérant)

Remet la tâche à faire et annule sa dernière validation (points retirés). **200** : la `Tache`. **409** : déjà à faire.

### Fiches d'info

Conseils pratiques du foyer (machine à laver, lave-vaisselle, tri…). Chaque fiche a un QR code à coller sur l'appareil :
il contient `https://<site>/app/fiches/{id}`, qui s'ouvre sur un téléphone ayant rejoint le foyer.
Chaque foyer reçoit une fois 3 fiches de base (`backend/src/donnees.ts`, `FICHES_DE_BASE`), liées au linge, à la vaisselle
et aux poubelles ; les foyers créés avant reçoivent les leurs au démarrage du backend.

- `GET /foyer/fiches` : **200** `Fiche[]` (tous les membres).
- `GET /fiches/{id}` : **200** `Fiche`. **404** : inconnue dans ce foyer.
- `POST /foyer/fiches` (gérant) : `{ "titre": "Four", "predefinieId": null, "conseils": ["Pyrolyse une fois par mois"] }` → **201** `Fiche`.
  `predefinieId` facultatif (id d'une tâche de base, ou `null`).
  Titre obligatoire (60 caractères max) ; conseils vides ignorés (30 max, 300 caractères chacun).
- `PATCH /fiches/{id}` (gérant) : `titre`, `predefinieId` et/ou `conseils` → **200** `Fiche`.
- `DELETE /fiches/{id}` (gérant) : **204**.

### `GET /objet/etat`

Lu par l'objet du foyer toutes les secondes. **200** : `{ "id": 2, "r": 255, "g": 140, "b": 0, "v": 1 }`
(éteint : `{ "id": null, "r": 0, "g": 0, "b": 0, "v": 5 }`).

### `POST /objet/suivant`, `POST /objet/precedent`

Boutons ◀ / ▶. Pas de corps. **200** : `EtatObjet`.

### `POST /objet/annonce`

**200** : `{ "texte": "Tâche à faire : Sortir les poubelles" }` (ou « Toutes les tâches sont faites, bravo ! »).
