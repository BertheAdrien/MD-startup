import { Component, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { Icone } from './icone'

/**
 * En-tête d'une page, comme dans la maquette : bouton retour et étiquette sur la première ligne,
 * puis le titre (italique minuscule), sa ligne d'explication et, à droite, des étiquettes passées en contenu.
 */
@Component({
  selector: 'ui-entete',
  imports: [RouterLink, Icone],
  template: `
    @if (retour() || etiquette()) {
      <div class="haut">
        @if (retour(); as r) {
          <a class="retour" [routerLink]="r" aria-label="Retour"><ui-icone nom="retour" [taille]="22" [trait]="2" /></a>
        } @else {
          <span></span>
        }
        @if (etiquette()) {
          <span class="etiquette">{{ etiquette() }}</span>
        }
      </div>
    }
    <div class="titre">
      <div>
        <h1>{{ titre() }}</h1>
        @if (sous()) {
          <p class="sous">{{ sous() }}</p>
        }
      </div>
      <div class="etiquettes"><ng-content /></div>
    </div>
  `,
})
export class Entete {
  titre = input.required<string>()
  sous = input('')
  retour = input<string | null>(null)
  etiquette = input('')
}
