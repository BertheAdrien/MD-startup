import { Component, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { heure, jourProchain, libelleRecurrence, nomMembre, type Foyer, type Tache } from '../api'
import { libelleDifficulte, texteCoef } from '../difficultes'
import { Pastille } from './pastille'

/**
 * Une tâche dans une liste <ul class="taches"> : couleur, nom, statut, qui l'a faite.
 * Les boutons d'action éventuels se passent en contenu : <li ui-ligne-tache ...><button>…</button></li>
 */
@Component({
  selector: 'li[ui-ligne-tache]',
  imports: [Pastille, RouterLink],
  host: {
    '[class.faite]': 'tache().statut === "faite"',
    '[class.courante]': 'tache().id === foyer().tacheCouranteId && tache().statut === "a_faire"',
  },
  template: `
    <ui-pastille [couleur]="tache().couleur" [grosse]="true" />
    <div class="infos">
      <strong>
        {{ tache().nom }}
        <span class="etiquette" [attr.data-difficulte]="tache().difficulte">{{ libelleDifficulte(tache().difficulte) }} {{ texteCoef(tache().difficulte) }}</span>
      </strong>
      @if (tache().statut === 'faite') {
        <small class="ok">✓ Faite par {{ auteur() }} à {{ heure(tache().faiteA) }}</small>
        @if (tache().prochaineLe; as jour) {
          <small>Revient {{ jourProchain(jour) }}</small>
        }
      } @else {
        <small>
          À faire · {{ libelleRecurrence(tache().recurrence) }}
          @if (tache().id === foyer().tacheCouranteId) { · <b>sur l'objet</b> }
        </small>
      }
      @if (tache().conseils.length > 0) {
        <a class="lien-conseils" [routerLink]="['/app/taches', tache().id]">💡 Conseils</a>
      }
    </div>
    <ng-content />
  `,
})
export class LigneTache {
  tache = input.required<Tache>()
  foyer = input.required<Foyer>()
  /** Membre connecté : affiche « toi » au lieu de son prénom. */
  moiId = input<number | null>(null)

  readonly heure = heure
  readonly jourProchain = jourProchain
  readonly libelleRecurrence = libelleRecurrence
  readonly libelleDifficulte = libelleDifficulte
  readonly texteCoef = texteCoef

  auteur() {
    const t = this.tache()
    return t.faitePar !== null && t.faitePar === this.moiId() ? 'toi' : nomMembre(this.foyer(), t.faitePar)
  }
}
