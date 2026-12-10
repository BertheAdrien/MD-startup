import { Component, input } from '@angular/core'
import { MARQUE } from '../marque'

/** Logo du produit (public/logo.png, nom dans marque.ts). En mode sombre : logo-sombre.png (texte blanc), voir styles.css. */
@Component({
  selector: 'ui-logo',
  host: { style: 'display: contents' },
  template: `
    <img class="logo logo-clair" [class.logo-petit]="petit()" [src]="marque.logo" [alt]="marque.nom" />
    <img class="logo logo-sombre" [class.logo-petit]="petit()" [src]="marque.logoSombre" [alt]="marque.nom" />
  `,
})
export class Logo {
  readonly marque = MARQUE
  petit = input(false)
}
