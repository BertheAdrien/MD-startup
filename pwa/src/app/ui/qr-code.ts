import { Component, effect, input, signal } from '@angular/core'
import QRCode from 'qrcode'

/** QR code d'un texte (généré dans le navigateur, rien n'est envoyé à un service externe). */
@Component({
  selector: 'ui-qr-code',
  template: `
    @if (image(); as src) {
      <img class="qr-image" [src]="src" [alt]="description()" />
    }
  `,
})
export class QrCode {
  texte = input.required<string>()
  /** Alternative lue par le lecteur d'écran (jamais le lien lui-même : il peut contenir un jeton). */
  description = input('QR code')
  image = signal('')

  constructor() {
    effect(() => {
      QRCode.toDataURL(this.texte(), { margin: 1, width: 240 })
        .then((src) => this.image.set(src))
        .catch(() => this.image.set(''))
    })
  }
}
