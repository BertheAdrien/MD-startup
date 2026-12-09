import { Component } from '@angular/core'
import { choisirTheme, estSombre } from '../theme'

/** Bascule clair / sombre (le premier appui quitte le mode « comme le téléphone »). */
@Component({
  selector: 'ui-bouton-theme',
  template: `
    <button class="lien petit bouton-theme" (click)="basculer()" [attr.aria-label]="sombre() ? 'Passer en mode clair' : 'Passer en mode sombre'">
      {{ sombre() ? '☀' : '☾' }}
    </button>
  `,
})
export class BoutonTheme {
  readonly sombre = estSombre
  basculer() {
    choisirTheme(estSombre() ? 'clair' : 'sombre')
  }
}
