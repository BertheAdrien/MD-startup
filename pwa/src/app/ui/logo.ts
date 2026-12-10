import { Component, computed, input } from '@angular/core'
import { MARQUE } from '../marque'
import { estSombre } from '../theme'

/**
 * Logo du produit (public/logo.png, nom dans marque.ts). En mode sombre : logo-sombre.png (texte blanc).
 * Une seule image dans la page : le navigateur ne télécharge que le logo affiché (éco-conception).
 */
@Component({
  selector: 'ui-logo',
  host: { style: 'display: contents' },
  template: `<img class="logo" [class.logo-petit]="petit()" [src]="src()" [alt]="marque.nom" />`,
})
export class Logo {
  readonly marque = MARQUE
  petit = input(false)
  src = computed(() => (estSombre() ? this.marque.logoSombre : this.marque.logo))
}
