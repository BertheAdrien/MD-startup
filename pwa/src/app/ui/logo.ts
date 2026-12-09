import { Component } from '@angular/core'
import { MARQUE } from '../marque'

/** Logo + nom du produit (viennent de marque.ts et public/logo.svg). */
@Component({
  selector: 'ui-logo',
  template: `<span class="logo"><img [src]="marque.logo" alt="" />{{ marque.nom }}</span>`,
})
export class Logo {
  readonly marque = MARQUE
}
