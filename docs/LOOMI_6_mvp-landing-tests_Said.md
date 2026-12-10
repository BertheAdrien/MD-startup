# 6. mvp prototypé, landing page et tests

Rédigé par : Saïd · Relu par : Prénom · Version : v1 · Date : 10/12

Le MVP de Loomi fait vivre tout le parcours en ligne, objet compris, pour tester 4 hypothèses auprès de 5 à 8 testeurs.

## 6.1 notre lecture du MVP

Un MVP n'est pas une version au rabais du produit final. **C'est l'expérience la plus courte qui permet d'apprendre si l'idée tient.**

Notre hypothèse centrale : un repère lumineux partagé à la maison réduit la charge mentale du gérant et pousse les membres à participer, sans esprit de compétition.

On a suivi la boucle construire, mesurer, apprendre :

1. Hypothèse : ce qu'on croit vrai et qu'on doit prouver.
2. Construire : le minimum pour vivre le parcours de bout en bout.
3. Mesurer : tests, landing page, historique des validations.
4. Apprendre : on garde, on corrige ou on abandonne.

### A hypothèses testées

| Hypothèse | Ce que le MVP permet d'observer | Critère de réussite |
|---|---|---|
| Le gérant met son foyer en place seul | Création du foyer, choix des tâches, invitation des membres par QR code | Foyer prêt en moins de 2 min, sans aide |
| Une couleur suffit à savoir quoi faire | Objet 3D : on demande au testeur quelle tâche il doit faire | 4 testeurs sur 5 répondent juste sans ouvrir l'application |
| Valider sur l'objet motive à participer | Badge sur l'objet, flash vert, son, points gagnés | Envie d'utiliser notée au moins 4 sur 5 |
| Le gérant voit la charge mieux partagée | Écran « Qui porte quoi » : part de chacun, temps gagné | Le gérant explique la répartition sans aide |

Figure 1 — hypothèses du MVP et critères de réussite. Source : équipe Loomi, 2026.

### B ce qu'on a mis dedans ou écarté

On a retenu ce qui sert à tester l'hypothèse. **Tout ce qui n'est pas montré en démo est simplifié ou écrit en dur.**

| Dans le MVP | Laissé de côté | Pourquoi |
|---|---|---|
| Foyer sans compte, invitation par QR code | Comptes et mots de passe | Tester l'usage, pas l'inscription |
| Objet simulé en 3D, son et annonce vocale | Objet physique (Raspberry Pi, LED, NFC) | Matériel non reçu, le simulateur fait vivre la même expérience |
| 10 tâches de base : couleur, répétition, pénibilité, points | Tâches entièrement libres | Démarrer vite, sans page blanche |
| Part de la charge par membre | Classement entre membres | Retiré : il crée de la compétition, contraire à l'hypothèse |
| Mise en ligne automatique | Notifications, tests automatisés | Inutiles pour apprendre |

Figure 2 — périmètre du MVP. Source : équipe Loomi, 2026.

L'objet est un MVP **simulé** : on fait vivre son expérience sans le fabriquer, pour savoir s'il vaut la peine d'être produit.

## 6.2 le prototype

Le prototype est en ligne et se teste par un simple lien (Source : prototype Loomi, 2026).

### A parcours démontré

1. Le gérant crée son foyer, ou essaie le foyer de démo, et choisit ses tâches.
2. Il ajoute les membres : chacun reçoit un QR code personnel et rejoint le foyer en le scannant.
3. L'objet s'allume sur la première tâche. Les boutons ◀ ▶ font défiler, « Annoncer » lit la tâche à voix haute.
4. Un membre pose sa carte sur l'objet : flash vert, la tâche est faite, l'objet passe à la suivante.
5. Tout est fait : la lumière devient blanche. Les tâches répétitives reviennent toutes seules.

[insérer visuel : LOOMI_6_fig3_demo.png]

Figure 3 — page démo : la PWA dans un téléphone et l'objet 3D, synchronisés. Source : prototype Loomi, 2026.

### B caractéristiques design

- Charte Loomi : blanc, pêche et orange, bouton principal noir, titres en italique minuscule, mode sombre en tons chauds.
- Pensé pour le téléphone : zones tactiles de 44 px minimum, texte de 13 px minimum (Source : W3C, WCAG 2.1, 2018).
- Contraste d'au moins 4,5:1, en clair comme en sombre (Source : W3C, WCAG 2.1, 2018).
- 24 couleurs de tâche lisibles par les personnes daltoniennes (Source : Okabe et Ito, Color Universal Design, 2008).
- La couleur n'est jamais la seule information : nom de la tâche et annonce vocale l'accompagnent.
- Un seul fichier de style : la charte se change à un seul endroit.

### C caractéristiques techniques

- PWA Angular, ouverte dans le navigateur du téléphone, sans installation.
- Serveur Node.js et base SQLite, plusieurs foyers en parallèle.
- Objet dessiné en 3D (Three.js) d'après le croquis : socle en chêne, anneau lumineux, lecteur NFC.
- Hébergé sur un VPS en HTTPS, mis en ligne automatiquement à chaque modification.

Le détail des choix techniques est dans la partie 7.

## 6.3 landing page

*À rédiger.*

## 6.4 tests utilisateurs

### A protocole

- Testeurs : 5 à 8 personnes, gérants (parents, colocataires organisateurs) et membres.
- Conditions : chacun sur son téléphone, dans un foyer vierge ou dans le foyer de démo.
- Scénarios : créer le foyer, ajouter une tâche hebdomadaire, valider une tâche sur l'objet, retrouver qui a fait quoi.
- Mesures : temps et réussite par scénario, blocages notés pendant que le testeur pense à voix haute, historique des validations.
- Questionnaire : facilité (1 à 5), compréhension de l'objet, envie de l'utiliser à la maison.
- Données : testeurs informés, seul un prénom est collecté, données supprimées après l'étude.

### B résultats

| Scénario | Réussite (%) | Temps moyen (min) | Blocages observés |
|---|---|---|---|
| Créer le foyer | … | … | … |
| Ajouter une tâche hebdomadaire | … | … | … |
| Valider une tâche sur l'objet | … | … | … |
| Retrouver qui a fait quoi | … | … | … |

Figure 4 — résultats des tests par scénario. Source : tests Loomi, décembre 2026.

*« Verbatim mot pour mot. »* — profil, âge

### C analyse et décisions

*À compléter : hypothèses confirmées ou non, ce qu'on change dans le produit.*

## Sources

- Luminésens, prototype Loomi, 2026 — https://loomi.bertadrien.fr/demo
- W3C, Web Content Accessibility Guidelines (WCAG) 2.1, 2018 — https://www.w3.org/TR/WCAG21/
- Okabe et Ito, Color Universal Design, 2008 — https://jfly.uni-koeln.de/color/

## À vérifier avant envoi

☐ titres numérotés (6. / 6.1 / A) et en minuscules
☐ chaque chiffre sourcé, chaque visuel légendé (figure 3 à insérer, résultats des tests à compléter)
☐ vocabulaire commun respecté
☐ aucune mise en forme manuelle
