import { inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { ErreurApi, api, messageErreur, type Foyer, type Membre } from './api'
import { rafraichir } from './polling'
import { enregistrerJeton, jeton } from './session'

/** Dernier membre connu sur cet appareil : sert à la barre de navigation (gérant ou membre). */
export const moiCourant = signal<Membre | null>(null)

/**
 * Membre connecté sur cet appareil + son foyer, rechargés toutes les `ms` millisecondes.
 * Sans jeton, ou si le QR code a été régénéré par le gérant : retour à l'accueil.
 * À appeler dans le constructeur d'un composant.
 */
export function suivreFoyer(ms = 3000) {
  const router = inject(Router)
  const moi = signal<Membre | null>(null)
  const foyer = signal<Foyer | null>(null)
  const erreur = signal('')

  async function charger() {
    if (!jeton()) {
      router.navigate(['/app'])
      return
    }
    try {
      const r = await api.moi()
      moi.set(r.membre)
      moiCourant.set(r.membre)
      foyer.set(r.foyer)
      erreur.set('')
    } catch (e) {
      if (e instanceof ErreurApi && e.status === 401) {
        enregistrerJeton(null)
        router.navigate(['/app'], { queryParams: { perdu: 1 } })
      } else erreur.set(messageErreur(e))
    }
  }

  rafraichir(charger, ms)
  return { moi, foyer, erreur, charger }
}
