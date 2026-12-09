import { Component, inject, signal } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { ErreurApi, api, messageErreur } from '../api'
import { MARQUE } from '../marque'
import { enregistrerJeton, jeton } from '../session'

/**
 * Entrée de l'application (/app).
 * Appareil déjà relié à un foyer : on va directement à son écran (gérant ou tâches).
 * Sinon : créer son foyer, essayer un foyer de démo, ou scanner le QR code reçu du gérant.
 */
@Component({
  selector: 'app-accueil',
  imports: [RouterLink],
  template: `
    @if (chargement()) {
      <p class="discret">Chargement…</p>
    } @else {
      <h1>{{ marque.nom }}</h1>
      <p class="discret">{{ marque.slogan }}</p>

      @if (perdu) {
        <p class="erreur">Ce QR code n'est plus valable. Demande un nouveau QR code au gérant de ton foyer.</p>
      }

      <div class="pile espace">
        <a class="bouton gros" routerLink="/app/nouveau">Créer mon foyer</a>
        <button class="secondaire" (click)="demo()" [disabled]="envoi()">Essayer avec un foyer de démo</button>
      </div>

      <div class="carte espace">
        <strong>Tu as reçu un QR code ?</strong>
        <p class="discret">
          Scanne-le avec l'appareil photo de ton téléphone : tu rejoins directement ton foyer, sans créer de compte.
        </p>
      </div>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class Accueil {
  private router = inject(Router)
  readonly marque = MARQUE
  readonly perdu = inject(ActivatedRoute).snapshot.queryParamMap.has('perdu')
  chargement = signal(!!jeton())
  envoi = signal(false)
  erreur = signal('')

  constructor() {
    if (jeton()) this.reprendre()
  }

  /** Appareil déjà relié : on va à l'écran du membre. */
  private async reprendre() {
    try {
      const { membre } = await api.moi()
      this.router.navigate([membre.role === 'gerant' ? '/app/gerant' : '/app/taches'], { replaceUrl: true })
    } catch (e) {
      if (e instanceof ErreurApi && e.status === 401) enregistrerJeton(null)
      else this.erreur.set(messageErreur(e))
      this.chargement.set(false)
    }
  }

  async demo() {
    this.envoi.set(true)
    try {
      const { jeton } = await api.creerFoyerDemo()
      enregistrerJeton(jeton)
      this.router.navigate(['/app/gerant'])
    } catch (e) {
      this.erreur.set(messageErreur(e))
    } finally {
      this.envoi.set(false)
    }
  }
}
