import { Component, signal } from '@angular/core'
import { api, messageErreur } from '../api'
import { enregistrerJeton, jeton } from '../session'
import { Simulateur } from './simulateur'

/**
 * Page de démo : à gauche, un téléphone qui affiche la vraie appli (iframe sur /app, même navigateur donc
 * même identité) ; à droite, l'objet 3D interactif. Une validation sur le téléphone fait flasher l'objet,
 * un badge NFC sur l'objet met à jour le téléphone : tout se voit sur un seul écran.
 */
@Component({
  selector: 'app-demo',
  imports: [Simulateur],
  template: `
    <div class="demo">
      <div class="titre-demo">
        <h1>Démo</h1>
        <p class="discret">
          L'appli du gérant à gauche, l'objet à droite. Touche une fois l'objet pour activer le son.
          <button class="secondaire petit" (click)="nouveauFoyer()" [disabled]="envoi()">Repartir d'un foyer de démo neuf</button>
        </p>
        @if (erreur()) {
          <p class="erreur">{{ erreur() }}</p>
        }
      </div>

      <div class="telephone">
        @for (n of [recharge()]; track n) {
          <iframe src="/app" title="Appli sur le téléphone"></iframe>
        }
      </div>

      <div class="cote-objet">
        @if (jeton()) {
          @for (n of [recharge()]; track n) {
            <app-simulateur />
          }
        } @else {
          <p class="discret centre-texte">
            Pas encore de foyer : crée-le dans le téléphone, ou
            <button class="petit" (click)="nouveauFoyer()" [disabled]="envoi()">lance un foyer de démo</button>
          </p>
        }
      </div>
    </div>
  `,
})
export class Demo {
  readonly jeton = jeton
  recharge = signal(0)
  envoi = signal(false)
  erreur = signal('')

  async nouveauFoyer() {
    this.envoi.set(true)
    try {
      const session = await api.creerFoyerDemo()
      enregistrerJeton(session.jeton)
      this.recharge.update((n) => n + 1) // le téléphone repart de l'accueil, l'objet se recrée sur le nouveau foyer
      this.erreur.set('')
    } catch (e) {
      this.erreur.set(messageErreur(e))
    } finally {
      this.envoi.set(false)
    }
  }
}
