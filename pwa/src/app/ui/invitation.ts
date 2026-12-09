import { Component, computed, input, signal } from '@angular/core'
import { lienInvitation, type Membre } from '../api'
import { QrCode } from './qr-code'

/** QR code personnel d'un membre + lien à partager : en le scannant, son téléphone est relié au foyer. */
@Component({
  selector: 'ui-invitation',
  imports: [QrCode],
  template: `
    @if (membre().jeton; as j) {
      <div class="invitation">
        <ui-qr-code [texte]="lien()" />
        <p class="discret">
          {{ membre().nom }} scanne ce QR code avec l'appareil photo de son téléphone. Aucun compte à créer.
        </p>
        <div class="ligne centre">
          <button class="secondaire petit" (click)="partager()">{{ copie() ? 'Lien copié ✓' : 'Partager le lien' }}</button>
        </div>
      </div>
    }
  `,
})
export class Invitation {
  membre = input.required<Membre>()
  lien = computed(() => lienInvitation(this.membre().jeton ?? ''))
  copie = signal(false)

  async partager() {
    const url = this.lien()
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Rejoindre le foyer', text: `${this.membre().nom}, rejoins le foyer :`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      this.copie.set(true)
      setTimeout(() => this.copie.set(false), 2000)
    } catch {
      prompt('Copie ce lien :', url)
    }
  }
}
