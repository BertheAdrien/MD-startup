import { Component, input } from '@angular/core'
import { rgb, type Couleur } from '../api'

/** Rond de la couleur d'une tâche. */
@Component({
  selector: 'ui-pastille',
  template: `<span class="pastille" [class.grosse]="grosse()" [style.background]="rgb(couleur())"></span>`,
  host: { style: 'display: contents' },
})
export class Pastille {
  couleur = input.required<Couleur>()
  grosse = input(false)
  readonly rgb = rgb
}
