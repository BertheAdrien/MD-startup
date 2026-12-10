import { Component, input } from '@angular/core'
import { heure, jourProchain, libelleRecurrence, nomMembre, type Foyer, type Tache } from '../api'
import { libelleDifficulte } from '../difficultes'
import { Icone } from './icone'
import { Pastille } from './pastille'

/**
 * Une tâche en ligne de liste (maquette « tâches du foyer ») : point de couleur, nom, réglages ou statut, chevron.
 * À poser sur un lien ou un bouton : <a class="l" ui-ligne-tache [routerLink]="…" [tache]="t" [foyer]="f"></a>
 */
@Component({
  selector: '[ui-ligne-tache]',
  imports: [Pastille, Icone],
  host: { '[class.faite]': 'tache().statut === "faite"' },
  template: `
    <ui-pastille [couleur]="tache().couleur" />
    <span class="tx">
      <b>{{ tache().nom }}</b>
      @if (tache().statut === 'faite') {
        <small>
          Faite par {{ auteur() }} à {{ heure(tache().faiteA) }}
          @if (tache().prochaineLe; as jour) { · revient {{ jourProchain(jour) }} }
        </small>
      } @else {
        <small>{{ libelleRecurrence(tache().recurrence) }} · {{ libelleDifficulte(tache().difficulte) }} · {{ tache().pointsGagnes }} pts</small>
      }
    </span>
    @if (tache().statut === 'a_faire' && tache().id === foyer().tacheCouranteId) {
      <span class="etiquette noire">Sur l'objet</span>
    }
    @if (chevron()) {
      <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
    }
  `,
})
export class LigneTache {
  tache = input.required<Tache>()
  foyer = input.required<Foyer>()
  /** Membre connecté : affiche « toi » au lieu de son prénom. */
  moiId = input<number | null>(null)
  chevron = input(true)

  readonly heure = heure
  readonly jourProchain = jourProchain
  readonly libelleRecurrence = libelleRecurrence
  readonly libelleDifficulte = libelleDifficulte

  auteur() {
    const t = this.tache()
    return t.faitePar !== null && t.faitePar === this.moiId() ? 'toi' : nomMembre(this.foyer(), t.faitePar)
  }
}
