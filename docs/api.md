# Contrat d'API

Référence commune entre la PWA (Dev A), le backend et l'objet (Dev B).
**Toute modification de ce fichier doit être annoncée à l'autre dev.**

- Base URL : `http://<IP-du-PC>:3000` (configurable côté PWA et côté objet)
- Format : JSON, UTF-8. CORS ouvert.
- Pas d'authentification : la PWA envoie juste l'`id` du membre quand c'est nécessaire.
- Un seul foyer existe à la fois.
- Erreurs : code HTTP 4xx + corps `{ "erreur": "message lisible" }`.

## Modèles

```ts
type Couleur = { r: number; g: number; b: number }   // 0..255

type Membre = {
  id: number
  nom: string
  role: "gerant" | "acteur"          // gerant = celui qui crée et gère le foyer
}

type TachePredefinie = {
  id: string                         // ex. "vaisselle"
  nom: string                        // ex. "Faire la vaisselle"
  couleurSuggeree: Couleur
}

type Tache = {
  id: number
  predefinieId: string
  nom: string
  couleur: Couleur
  statut: "a_faire" | "faite"
  faitePar: number | null            // id du membre qui a validé
  faiteA: string | null              // date ISO 8601
}

type Foyer = {
  id: number
  nom: string
  membres: Membre[]
  taches: Tache[]                    // triées par id
  tacheCouranteId: number | null     // tâche affichée par l'objet, null si tout est fait
}

type EtatObjet = { id: number | null; r: number; g: number; b: number; v: number }
```

## Règles de l'objet

- L'objet affiche **une seule tâche à la fois**, en lumière statique : la tâche courante.
- **Boucle** = les tâches `a_faire`, triées par `id`. Les tâches faites sortent de la boucle et leur couleur n'est plus jamais affichée.
- Au départ, et chaque fois que la tâche courante sort de la boucle, la tâche courante devient **la première tâche disponible** après elle (en bouclant).
- `suivant` / `precedent` se déplacent dans la boucle et bouclent aux extrémités.
- S'il n'y a plus de tâche à faire, `tacheCouranteId = null` et l'objet est **éteint** (`r=g=b=0`).
- `v` est un compteur de validations : il augmente de 1 à chaque validation. L'objet peut s'en servir pour faire un flash vert (bonus). Il ne sert à rien d'autre.

---

## `GET /taches-predefinies`

Liste des tâches sélectionnables par le gérant (en dur dans le backend).

**200**
```json
[
  { "id": "vaisselle",  "nom": "Faire la vaisselle",  "couleurSuggeree": { "r": 0,   "g": 120, "b": 255 } },
  { "id": "poubelles",  "nom": "Sortir les poubelles", "couleurSuggeree": { "r": 255, "g": 140, "b": 0 } },
  { "id": "linge",      "nom": "Étendre le linge",     "couleurSuggeree": { "r": 180, "g": 0,   "b": 255 } },
  { "id": "aspirateur", "nom": "Passer l'aspirateur",  "couleurSuggeree": { "r": 255, "g": 0,   "b": 60 } },
  { "id": "lit",        "nom": "Faire son lit",        "couleurSuggeree": { "r": 255, "g": 220, "b": 0 } },
  { "id": "table",      "nom": "Mettre la table",      "couleurSuggeree": { "r": 0,   "g": 220, "b": 200 } },
  { "id": "plantes",    "nom": "Arroser les plantes",  "couleurSuggeree": { "r": 120, "g": 255, "b": 0 } },
  { "id": "chat",       "nom": "Nourrir le chat",      "couleurSuggeree": { "r": 255, "g": 100, "b": 180 } }
]
```

## `POST /foyer`

Crée le foyer. **Remplace** le foyer existant (et supprime ses tâches).
Il faut au moins un membre `gerant`.

**Requête**
```json
{
  "nom": "Famille Martin",
  "membres": [
    { "nom": "Claire", "role": "gerant" },
    { "nom": "Léo",    "role": "acteur" },
    { "nom": "Inès",   "role": "acteur" }
  ]
}
```

**201** : le `Foyer` créé
```json
{
  "id": 1,
  "nom": "Famille Martin",
  "membres": [
    { "id": 1, "nom": "Claire", "role": "gerant" },
    { "id": 2, "nom": "Léo",    "role": "acteur" },
    { "id": 3, "nom": "Inès",   "role": "acteur" }
  ],
  "taches": [],
  "tacheCouranteId": null
}
```

**400** : nom manquant, aucun membre ou aucun gérant.

## `GET /foyer`

Foyer courant avec ses membres et ses tâches.

**200**
```json
{
  "id": 1,
  "nom": "Famille Martin",
  "membres": [
    { "id": 1, "nom": "Claire", "role": "gerant" },
    { "id": 2, "nom": "Léo",    "role": "acteur" },
    { "id": 3, "nom": "Inès",   "role": "acteur" }
  ],
  "taches": [
    { "id": 1, "predefinieId": "vaisselle", "nom": "Faire la vaisselle", "couleur": { "r": 0, "g": 120, "b": 255 },
      "statut": "faite", "faitePar": 2, "faiteA": "2026-12-11T11:02:13.000Z" },
    { "id": 2, "predefinieId": "poubelles", "nom": "Sortir les poubelles", "couleur": { "r": 255, "g": 140, "b": 0 },
      "statut": "a_faire", "faitePar": null, "faiteA": null }
  ],
  "tacheCouranteId": 2
}
```

**404** : aucun foyer créé.

## `POST /foyer/taches`

Ajoute une tâche prédéfinie au foyer, avec sa couleur.

**Requête**
```json
{ "predefinieId": "linge", "couleur": { "r": 180, "g": 0, "b": 255 } }
```

**201** : la `Tache` créée
```json
{ "id": 3, "predefinieId": "linge", "nom": "Étendre le linge", "couleur": { "r": 180, "g": 0, "b": 255 },
  "statut": "a_faire", "faitePar": null, "faiteA": null }
```

**400** : `predefinieId` inconnu ou couleur invalide.
**404** : aucun foyer créé.
**409** : tâche déjà présente dans le foyer.

## `GET /objet/etat`

Lu par l'objet toutes les 1 à 2 s. Réponse volontairement minimale.

**200**
```json
{ "id": 2, "r": 255, "g": 140, "b": 0, "v": 1 }
```
Plus rien à faire :
```json
{ "id": null, "r": 0, "g": 0, "b": 0, "v": 5 }
```

## `POST /objet/suivant`

Bouton « avancer » : passe à la tâche suivante de la boucle.
Pas de corps. **200** : `EtatObjet` (même format que `GET /objet/etat`).

## `POST /objet/precedent`

Bouton « reculer » : revient à la tâche précédente de la boucle.
Pas de corps. **200** : `EtatObjet`.

## `POST /objet/annonce`

Renvoie le texte que l'enceinte doit lire (la PWA le lit avec `speechSynthesis`).
Pas de corps.

**200**
```json
{ "texte": "Tâche à faire : Sortir les poubelles" }
```
Plus rien à faire :
```json
{ "texte": "Toutes les tâches sont faites, bravo !" }
```

## `POST /taches/{id}/valider`

Validation d'une tâche par un membre (simulation du scan NFC).
La tâche passe à `faite`, sort de la boucle, `v` augmente de 1. Si c'était la tâche courante, l'objet passe à la tâche disponible suivante.

**Requête**
```json
{ "membreId": 2 }
```

**200** : la `Tache` mise à jour
```json
{ "id": 2, "predefinieId": "poubelles", "nom": "Sortir les poubelles", "couleur": { "r": 255, "g": 140, "b": 0 },
  "statut": "faite", "faitePar": 2, "faiteA": "2026-12-11T11:05:40.000Z" }
```

**400** : `membreId` inconnu.
**404** : tâche inconnue.
**409** : tâche déjà faite.

## `POST /reset`

Remet les données de démo : foyer « Famille Martin », 3 membres (Claire gérante, Léo et Inès acteurs), 5 tâches à faire (vaisselle, poubelles, linge, aspirateur, lit) avec leurs couleurs suggérées. La tâche courante est la vaisselle, `v = 0`.

Pas de corps. **200** : le `Foyer` (même format que `GET /foyer`).
