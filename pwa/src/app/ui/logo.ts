import { Component, input } from '@angular/core'
import { MARQUE } from '../marque'

/** Logo du produit (public/logo.png, nom dans marque.ts). Le texte noir s'éclaircit en mode sombre (styles.css). */
@Component({
  selector: 'ui-logo',
  host: { style: 'display: contents' },
  template: `<img class="logo" [class.petit]="petit()" [src]="marque.logo" [alt]="marque.nom" />`,
})
export class Logo {
  readonly marque = MARQUE
  petit = input(false)
}
