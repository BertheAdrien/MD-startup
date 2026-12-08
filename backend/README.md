# Backend

Express + TypeScript, SQLite via `node:sqlite` (Node 22.5+, testé avec Node 24). Contrat : [../docs/api.md](../docs/api.md).

## Lancer

```bash
cp .env.example .env      # PORT et DB_FILE, rien de secret
npm install
npm run dev               # redémarre à chaque modification
```

Au démarrage, le backend affiche son adresse sur le réseau local (à mettre dans la PWA et l'objet).
Le message `ExperimentalWarning: SQLite is an experimental feature` est normal.

Les tâches répétitives (tous les N jours, certains jours de la semaine) redeviennent « à faire » toutes seules : le backend vérifie avant chaque requête.

La base `menage.db` est créée au premier lancement avec les données de démo. Pour repartir de zéro : `POST /reset`, ou supprimer `menage.db`.

## Tester avec curl

Dans Git Bash (sous PowerShell, écrire `curl.exe` au lieu de `curl`).

```bash
B=http://localhost:3000

# Données de démo : Famille Martin, Claire (gérante, id 1), Léo (2), Inès (3), 5 tâches
curl -X POST $B/reset
curl $B/foyer
curl $B/taches-predefinies

# Objet
curl $B/objet/etat                 # {"id":1,"r":0,"g":120,"b":255,"v":0}  vaisselle
curl -X POST $B/objet/suivant      # poubelles
curl -X POST $B/objet/precedent    # vaisselle
curl -X POST $B/objet/precedent    # boucle : lit
curl -X POST $B/objet/annonce      # {"texte":"Tâche à faire : Faire son lit"}

# Scan NFC simulé : Léo valide la vaisselle
curl -X POST $B/taches/1/valider -H "Content-Type: application/json" -d '{"membreId":2}'
curl $B/objet/etat                 # v passe à 1, la vaisselle sort de la boucle

# Gérant : ajouter une tâche
curl -X POST $B/foyer/taches -H "Content-Type: application/json" \
  -d '{"predefinieId":"chat","couleur":{"r":255,"g":100,"b":180}}'

# Créer un nouveau foyer (remplace l'actuel, sans tâches)
curl -X POST $B/foyer -H "Content-Type: application/json" \
  -d '{"nom":"Coloc","membres":[{"nom":"Sam","role":"gerant"},{"nom":"Alex","role":"acteur"}]}'

# Cas d'erreur
curl -X POST $B/taches/1/valider -H "Content-Type: application/json" -d '{"membreId":2}'   # 409 déjà faite
curl -X POST $B/taches/99/valider -H "Content-Type: application/json" -d '{"membreId":2}'  # 404
```
