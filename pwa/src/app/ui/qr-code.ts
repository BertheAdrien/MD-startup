import { Component, effect, input, signal } from '@angular/core'
import QRCode from 'qrcode'

/** QR code d'un texte (généré dans le navigateur, rien n'est envoyé à un service externe). */
@Component({
  selector: 'ui-qr-code',
  template: `
    @if (image(); as src) {
      <img class="qr-image" [src]="src" [alt]="'QR code : ' + texte()" />
    }
  `,
})
export class QrCode {
  texte = input.required<string>()
  image = signal('')

  constructor() {
    effect(() => {
      QRCode.toDataURL(this.texte(), { margin: 1, width: 240 })
        .then((src) => this.image.set(src))
        .catch(() => this.image.set(''))
    })
  }
}
