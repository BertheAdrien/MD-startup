import { Component, computed, input, signal } from '@angular/core'
import { lienInvitation, type Membre } from '../api'
import { Icone } from './icone'
import { QrCode } from './qr-code'

/** QR code personnel d'un membre + lien à partager : en le scannant, son téléphone est relié au foyer. */
@Component({
  selector: 'ui-invitation',
  imports: [QrCode, Icone],
  template: `
    @if (membre().jeton; as j) {
      <div class="carte-d">
        <div class="tete">
          <span class="rond"><ui-icone nom="qr" [taille]="18" /></span>
          <span class="etiquette">QR code de {{ membre().nom }}</span>
        </div>
        <div class="qr"><ui-qr-code [texte]="lien()" [description]="'QR code personnel de ' + membre().nom + ' pour rejoindre le foyer'" /></div>
        <p class="centre-texte">{{ membre().nom }} le scanne avec l'appareil photo de son téléphone. Aucun compte à créer.</p>
      </div>
      <button class="secondaire large partager" (click)="partager()">
        <ui-icone nom="partage" [taille]="18" /> {{ copie() ? 'Lien copié' : 'Partager le lien' }}
      </button>
    }
  `,
  styles: `
    .partager {
      margin-top: var(--espace-3);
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
