import { Component, inject, signal } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { ErreurApi, api, messageErreur } from '../api'
import { MARQUE } from '../marque'
import { enregistrerJeton, jeton } from '../session'
import { Icone } from '../ui/icone'
import { Logo } from '../ui/logo'

/**
 * Entrée de l'application (/app).
 * Appareil déjà relié à un foyer : on va directement à son écran (gérant ou tâches).
 * Sinon : créer son foyer, essayer un foyer de démo, ou scanner le QR code reçu du gérant.
 */
@Component({
  selector: 'app-accueil',
  imports: [RouterLink, Logo, Icone],
  template: `
    @if (chargement()) {
      <p class="discret">Chargement…</p>
    } @else {
      <div class="haut-accueil">
        <h1 class="titre-logo"><ui-logo /></h1>
        <p class="sous">{{ marque.slogan }}</p>
      </div>

      @if (perdu) {
        <p class="erreur" role="alert">Ce QR code n'est plus valable. Demande un nouveau QR code au gérant de ton foyer.</p>
      }

      <div class="carte-d">
        <div class="tete">
          <span class="rond"><ui-icone nom="maison" [taille]="18" /></span>
          <span class="etiquette">Sans compte</span>
        </div>
        <h3 aria-level="2">Un foyer, un objet, des tâches</h3>
        <p>Le gérant crée le foyer et invite chacun avec un QR code personnel.</p>
      </div>

      <div class="pile">
        <a class="bouton large" routerLink="/app/nouveau">Créer un nouveau foyer</a>
        <button class="secondaire large" (click)="demo()" [disabled]="envoi()">Essayer avec un foyer de démo</button>
      </div>

      <p class="note"><ui-icone nom="qr" [taille]="16" /> Tu as reçu un QR code ? Scanne-le avec l'appareil photo de ton téléphone : tu rejoins ton foyer, sans compte.</p>

      @if (!dansLeTelephone) {
        <div class="pile"><a class="lien lien-demo" routerLink="/demo">Démo sur grand écran : l'appli et l'objet côte à côte</a></div>
      }
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
    }
  `,
  styles: `
    .haut-accueil {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding-top: var(--espace-7);
      margin-bottom: var(--espace-6);
    }
    .haut-accueil .sous {
      max-width: var(--largeur-sous-titre-accueil);
      margin-top: var(--espace-4);
    }
  `,
})
export class Accueil {
  private router = inject(Router)
  readonly marque = MARQUE
  readonly dansLeTelephone = window.self !== window.top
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
