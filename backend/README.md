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

Plusieurs foyers coexistent dans `menage.db`. Chaque membre est identifié par son **jeton** (en-tête `X-Membre`), contenu dans son QR code. Pour repartir de zéro : supprimer `menage.db`. Une base de l'ancienne version (mono-foyer) est vidée automatiquement au démarrage.

## Tester avec curl

Dans Git Bash (sous PowerShell, écrire `curl.exe` au lieu de `curl`).

```bash
B=http://localhost:3000
J='Content-Type: application/json'

# Créer un foyer : la réponse contient le jeton du gérant
curl -X POST $B/foyers -H "$J" -d '{"nom":"Coloc","gerant":"Claire"}'
G=<jeton du gérant>

# Ou un foyer de démo pré-rempli (Famille Martin, 5 tâches)
curl -X POST $B/foyers/demo

curl $B/moi -H "X-Membre: $G"
curl $B/taches-predefinies

# Gérant : tâches (minutes et points facultatifs) et membres
curl -X POST $B/foyer/taches -H "X-Membre: $G" -H "$J"   -d '{"predefinieId":"vaisselle","couleur":{"r":0,"g":120,"b":255},"recurrence":{"type":"intervalle","nbJours":1},"minutes":15,"points":10}'
curl -X PATCH $B/taches/1 -H "X-Membre: $G" -H "$J" -d '{"points":20}'
curl -X POST $B/foyer/membres -H "X-Membre: $G" -H "$J" -d '{"nom":"Tim"}'    # renvoie le jeton de Tim
T=<jeton de Tim>

# Objet du foyer
curl $B/objet/etat -H "X-Membre: $T"
curl -X POST $B/objet/suivant -H "X-Membre: $T"
curl -X POST $B/objet/annonce -H "X-Membre: $T"

# Tim fait la vaisselle (lui-même), ou le gérant badge pour lui (membreId)
curl -X POST $B/taches/1/valider -H "X-Membre: $T" -H "$J" -d '{}'
curl $B/foyer -H "X-Membre: $T"                                   # points de Tim, pas de jetons (il n'est pas gérant)

# Gérant : remettre à faire (annule les points), régénérer le QR de Tim, retirer
curl -X POST $B/taches/1/remettre -H "X-Membre: $G"
curl -X POST $B/foyer/membres/2/regenerer -H "X-Membre: $G"       # l'ancien jeton de Tim → 401
curl -X DELETE $B/taches/1 -H "X-Membre: $G"

# Cas d'erreur
curl $B/foyer                                                     # 401 sans jeton
curl -X POST $B/foyer/taches -H "X-Membre: $T" -H "$J" -d '{}'    # 403 : Tim n'est pas gérant
```
