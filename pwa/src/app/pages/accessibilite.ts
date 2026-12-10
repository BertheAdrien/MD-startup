import { Component } from '@angular/core'
import { RouterLink } from '@angular/router'
import { LEGAL, MARQUE } from '../marque'

/** Déclaration et charte d'accessibilité (modèle RGAA). Coordonnées dans marque.ts. */
@Component({
  selector: 'app-accessibilite',
  imports: [RouterLink],
  template: `
    <a routerLink="/app/parametres">← Paramètres</a>
    <h1>Accessibilité</h1>

    <section class="texte-legal">
      <p>
        {{ legal.editeur }} veut que {{ marque.nom }} soit utilisable par tout le monde, quel que soit l'âge, le
        handicap ou l'appareil. Cette page décrit nos engagements et l'état actuel de l'application.
      </p>

      <h2>État de conformité</h2>
      <p>
        {{ marque.nom }} est un prototype : <strong>aucun audit</strong> de conformité au RGAA (référentiel général
        d'amélioration de l'accessibilité) n'a encore été réalisé. L'application est donc à ce jour
        <strong>non conforme</strong> au sens du RGAA. Un audit est prévu avant toute mise en service publique.
      </p>

      <h2>Nos engagements</h2>
      <ul>
        <li><strong>La couleur n'est jamais seule</strong> : chaque tâche affiche aussi son nom et son statut en texte, et l'objet peut annoncer la tâche à voix haute.</li>
        <li><strong>Lisibilité</strong> : contrastes soignés (à vérifier lors de l'audit), textes agrandissables par le navigateur, mode clair et mode sombre.</li>
        <li><strong>Clavier et lecteurs d'écran</strong> : vrais boutons et liens, libellés explicites sur les boutons à icône, titres de page.</li>
        <li><strong>Mouvement</strong> : l'application n'anime rien de façon automatique.</li>
        <li><strong>Alternative à la 3D</strong> : toutes les actions de l'objet ont des commandes classiques, sous la vue 3D.</li>
        <li><strong>Sans compte</strong> : pas d'identifiant ni de mot de passe à retenir, on rejoint son foyer en scannant un QR code.</li>
      </ul>

      <h2>Limites connues</h2>
      <ul>
        <li>La vue 3D de l'objet n'est pas utilisable au clavier ni au lecteur d'écran : utiliser les commandes sans 3D.</li>
        <li>Rejoindre un foyer demande de scanner un QR code, donc un téléphone avec appareil photo.</li>
      </ul>

      <h2>Nous signaler un problème</h2>
      <p>
        Si vous ne pouvez pas accéder à un contenu ou à une fonction, écrivez à {{ legal.contact }} : nous vous
        répondrons et vous proposerons une alternative.
      </p>
      <p>
        Sans réponse satisfaisante, vous pouvez contacter le Défenseur des droits (defenseurdesdroits.fr, ou par courrier
        gratuit : Défenseur des droits, Libre réponse 71120, 75342 Paris CEDEX 07).
      </p>

      <p class="discret">Dernière mise à jour : {{ legal.miseAJour }}.</p>
    </section>
  `,
})
export class Accessibilite {
  readonly marque = MARQUE
  readonly legal = LEGAL
}
