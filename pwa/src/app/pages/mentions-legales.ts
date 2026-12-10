import { Component } from '@angular/core'
import { RouterLink } from '@angular/router'
import { LEGAL, MARQUE } from '../marque'

/** Mentions légales (LCEN, art. 6) et informations sur les données personnelles (RGPD). Textes dans marque.ts. */
@Component({
  selector: 'app-mentions-legales',
  imports: [RouterLink],
  template: `
    <a routerLink="/app/parametres">← Paramètres</a>
    <h1>Mentions légales</h1>

    <section class="texte-legal">
      <h2>Éditeur</h2>
      <p>
        {{ marque.nom }} est édité par {{ legal.editeur }} ({{ legal.statut }}), {{ legal.adresse }}.<br />
        Directeur ou directrice de la publication : {{ legal.directeurPublication }}.<br />
        Contact : {{ legal.contact }}.
      </p>

      <h2>Hébergement</h2>
      <p>{{ legal.hebergeur }}</p>

      <h2>Données personnelles</h2>
      <p>{{ marque.nom }} ne demande ni compte, ni adresse e-mail, ni mot de passe. Les données traitées sont :</p>
      <ul>
        <li>le nom du foyer et les prénoms (ou surnoms) des membres, saisis par le gérant ;</li>
        <li>les tâches du foyer, leurs réglages, et qui les a faites et quand (pour la répartition et les points) ;</li>
        <li>
          sur chaque téléphone, un identifiant aléatoire (le « jeton » du QR code) et le choix du thème, enregistrés
          dans le navigateur.
        </li>
      </ul>
      <p>
        Ces données servent uniquement au fonctionnement de l'application. Elles ne sont ni vendues, ni transmises à des
        tiers, et ne servent à aucune publicité. Il n'y a ni cookie publicitaire ni outil de mesure d'audience.
        L'annonce vocale de l'objet utilise la synthèse vocale du navigateur.
      </p>
      <p>
        Base légale : l'exécution du service demandé par le gérant du foyer. Durée de conservation : tant que le foyer
        existe. Le gérant peut retirer un membre ; pour supprimer tout un foyer, écrire à {{ legal.contact }}.
      </p>
      <p>
        Vous disposez d'un droit d'accès, de rectification, d'effacement et d'opposition sur vos données : écrire à
        {{ legal.contact }}. Vous pouvez aussi saisir la CNIL (cnil.fr).
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>Les textes, le logo et les visuels de {{ marque.nom }} sont la propriété de leurs auteurs.</p>

      <p class="discret">Dernière mise à jour : {{ legal.miseAJour }}.</p>
    </section>
  `,
})
export class MentionsLegales {
  readonly marque = MARQUE
  readonly legal = LEGAL
}
