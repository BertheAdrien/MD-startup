# Déploiement (CI/CD)

Production : **https://loomi.bertadrien.fr**

À chaque push sur `main`, GitHub Actions (`.github/workflows/deploy.yml`) :
1. vérifie les types du backend et construit la PWA (aussi sur les pull requests) ;
2. envoie le projet sur le VPS dans `/home/debian/loomi` (par SSH, utilisateur `debian`) ;
3. relance les conteneurs avec `docker-compose up -d --build` ;
4. vérifie que `https://loomi.bertadrien.fr/api/taches-predefinies` répond.

## Sur le VPS

Même schéma que les autres apps du VPS :
- `backend` : Node 24 + SQLite, la base est dans le volume Docker `loomi_donnees` (conservée entre les déploiements).
- `web` : Caddy sert la PWA et transmet `/api/*` au backend. Écoute uniquement sur `127.0.0.1:3030`.
- Le **nginx du VPS** (partagé avec les autres sites) expose `127.0.0.1:3030` sur `https://loomi.bertadrien.fr`,
  certificat Let's Encrypt via Certbot (renouvellement automatique). Config : `deploy/nginx-loomi.conf`, installée une seule fois.

Commandes utiles (sur le VPS) :
```bash
cd ~/loomi
docker-compose ps
docker-compose logs -f backend
curl -X POST https://loomi.bertadrien.fr/api/foyers/demo  # créer un foyer de démo (renvoie le jeton)
```

## Configuration GitHub (une seule fois)

Settings → Secrets and variables → Actions. **Aucun secret dans le code.**

| Type | Nom | Valeur |
|---|---|---|
| Secret | `VPS_HOST` | `193.70.113.80` |
| Secret | `VPS_USER` | `debian` |
| Secret | `VPS_SSH_KEY` | clé privée **dédiée au déploiement** (`~/.ssh/menage_deploy`), pas une clé perso |
| Secret | `VPS_KNOWN_HOSTS` | empreinte du VPS : `ssh-keyscan 193.70.113.80` |
| Variable | `DOMAINE` | `loomi.bertadrien.fr` |

Tant que `DOMAINE` n'est pas renseignée, la CI tourne mais le déploiement est sauté.
