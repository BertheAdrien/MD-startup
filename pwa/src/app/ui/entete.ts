import { Component, DestroyRef, effect, inject, input } from '@angular/core'
import { pageCourante } from '../page-courante'

/**
 * Grand titre d'une page (italique minuscule, comme la maquette), sa ligne d'explication et, à droite,
 * des étiquettes passées en contenu. Le bouton retour et le titre compact sont dans l'en-tête fixe de l'appli
 * (app.ts) : la page les lui donne ici via `retour` et `titre`.
 */
@Component({
  selector: 'ui-entete',
  template: `
    <div class="titre">
      <div>
        <h1 tabindex="-1">{{ titre() }}</h1>
        @if (sous()) {
          <p class="sous">{{ sous() }}</p>
        }
      </div>
      <div class="etiquettes">
        @if (etiquette()) {
          <span class="etiquette">{{ etiquette() }}</span>
        }
        <ng-content />
      </div>
    </div>
  `,
})
export class Entete {
  titre = input.required<string>()
  sous = input('')
  /** Page où mène le bouton retour de l'en-tête (aucun bouton si vide). */
  retour = input<string | null>(null)
  etiquette = input('')

  constructor() {
    let mien: object | null = null
    effect(() => {
      mien = { titre: this.titre(), retour: this.retour() }
      pageCourante.set(mien as { titre: string; retour: string | null })
    })
    // On n'efface que si la page suivante n'a pas déjà donné les siens
    inject(DestroyRef).onDestroy(() => {
      if (pageCourante() === mien) pageCourante.set({ titre: '', retour: null })
    })
  }
}
