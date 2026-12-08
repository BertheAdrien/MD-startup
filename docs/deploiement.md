# Déploiement (CI/CD)

À chaque push sur `main`, GitHub Actions (`.github/workflows/deploy.yml`) :
1. vérifie les types du backend et construit la PWA (aussi sur les pull requests) ;
2. envoie le projet sur le VPS dans `/opt/menage` (par SSH) ;
3. relance les conteneurs avec `docker compose up -d --build` ;
4. vérifie que `https://<DOMAINE>/api/objet/etat` répond.

## Sur le VPS

- `backend` : Node 24 + SQLite, la base est dans le volume Docker `donnees` (conservée entre les déploiements).
- `web` : Caddy sert la PWA et transmet `/api/*` au backend. HTTPS automatique (Let's Encrypt) pour le domaine.
- Ports 80 et 443 utilisés par Caddy.

Commandes utiles (sur le VPS) :
```bash
cd /opt/menage
docker compose ps
docker compose logs -f backend
curl -X POST https://<DOMAINE>/api/reset        # remettre les données de démo
```

## Configuration GitHub (une seule fois)

Settings → Secrets and variables → Actions. **Aucun secret dans le code.**

| Type | Nom | Valeur |
|---|---|---|
| Secret | `VPS_HOST` | IP ou nom du VPS |
| Secret | `VPS_USER` | utilisateur SSH (ex. `root`) |
| Secret | `VPS_SSH_KEY` | clé privée **dédiée au déploiement** (pas ta clé perso) |
| Secret | `VPS_KNOWN_HOSTS` | empreinte du VPS : `ssh-keyscan <VPS_HOST>` |
| Variable | `DOMAINE` | nom de domaine qui pointe vers le VPS |

Tant que `DOMAINE` n'est pas renseignée, la CI tourne mais le déploiement est sauté.
