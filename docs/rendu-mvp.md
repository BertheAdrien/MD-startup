# Loomi : MVP, landing page et tests utilisateurs

> Un objet lumineux affiche la couleur de la tâche ménagère à faire. Une application mobile organise le foyer. Démo : https://loomi.bertadrien.fr

## MVP prototypé

**Hypothèse testée :** un repère visuel partagé à la maison réduit la charge mentale et pousse chacun à participer.
**Le MVP** permet de vivre le parcours de bout en bout. Le gérant crée le foyer et ses tâches colorées, puis chaque membre rejoint le foyer avec son QR code. L'objet allume la tâche courante. Une fois validée, elle sort de la boucle, et quand tout est fait la lumière devient blanche.
**Laissé de côté exprès :** Faute de matériel, l'objet physique est **simulé en 3D**.

**Comment :** on a d'abord écrit le backend API pour développer à deux en parallèle. On a choisi une PWA, testable sur n'importe quel téléphone sans installation. Le design est centralisé (charte Figma appliquée en un fichier) et l'app est déployée automatiquement à chaque modification.

![Cartographie technique](cartographie-technique.png)

**Appris :** couper est le plus dur. Un imprévu (pas de matériel) ne bloque pas un MVP. Un parcours complet vaut mieux que dix écrans à moitié finis.

**Demain :** si l'hypothèse tient, on repart sur un vrai produit : appli **React Native**, base **PostgreSQL**, vrais comptes, **tests unitaires** et **CI/CD complète** (tests avant fusion, préproduction), vrai objet (Raspberry Pi et LED).

## Landing page

*À compléter : URL, calls to action testés et chiffres obtenus.*

## Tests utilisateurs

*À compléter : protocole (nombre de testeurs, scénarios), résultats, analyse et décisions.*
