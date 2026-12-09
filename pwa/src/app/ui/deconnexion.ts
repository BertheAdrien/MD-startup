import { Component, inject, input } from '@angular/core'
import { Router } from '@angular/router'
import { enregistrerJeton } from '../session'

/** Délie cet appareil du foyer (on pourra le relier à nouveau en scannant son QR code). */
@Component({
  selector: 'ui-deconnexion',
  template: `
    <div class="pile espace">
      <button class="lien" (click)="quitter()">Délier cet appareil du foyer</button>
    </div>
  `,
})
export class Deconnexion {
  private router = inject(Router)
  gerant = input(false)

  quitter() {
    const message = this.gerant()
      ? 'Délier cet appareil ? Pour revenir, il te faudra ton QR code de gérant (section Membres). Pense à le garder.'
      : 'Délier cet appareil ? Pour revenir, il faudra scanner à nouveau ton QR code.'
    if (!confirm(message)) return
    enregistrerJeton(null)
    this.router.navigate(['/app'])
  }
}
