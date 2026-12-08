# Prompt de reprise (mercredi 9 décembre)

À copier-coller tel quel dans Claude Code, depuis la racine du projet :

---

On reprend le projet. Lis d'abord `CLAUDE.md`, `TODO.md` et `docs/api.md`.

Contexte des décisions d'hier :
- Pas d'objet physique (pas de matériel) : l'objet, c'est uniquement le simulateur 3D (`/objet`).
- Démo vendredi 11 décembre à 12 h, en production sur https://loomi.bertadrien.fr (CI/CD GitHub Actions → VPS).
- Pour les tests utilisateurs : **multi-foyer avec code d'invitation**, pas de comptes pour l'instant.
  L'objet 3D est relié au foyer (pas à un utilisateur). Les comptes viendront plus tard, par-dessus ce socle
  (un foyer aura alors un propriétaire), donc conçois le multi-foyer pour que ça s'y branche sans rien casser.

Ordre de travail pour aujourd'hui, en t'arrêtant à la fin de chaque étape pour que je teste dans l'interface :
1. **Fondations du design** (TODO §1) : design tokens en variables CSS dans `pwa/src/theme.css`, plus aucune valeur
   en dur dans `styles.css` ni dans les composants, composants de base réutilisables. La charte graphique arrivera
   plus tard : on ne devra modifier que ce fichier (+ le logo).
2. **Landing page** (TODO §2) : sur `/`, l'application passe sous `/app`. Une section = un composant, textes
   regroupés dans un seul fichier, mobile d'abord.
3. **Multi-foyer avec code d'invitation** (TODO §4a) : propose-moi d'abord le nouveau contrat `docs/api.md`
   (c'est un changement de contrat à signaler à l'autre dev) avant de coder.
4. `docs/demo.md` (TODO §3) si on a le temps.

Rappels : aucun secret dans le code ; coche les cases de `TODO.md` au fur et à mesure ; ne commit/push que quand je le demande.

---

## Encore à faire de mon côté (pas par Claude)

- Configurer les secrets GitHub du déploiement (voir `docs/deploiement.md`), sinon les push sur `main` ne déploient pas.
