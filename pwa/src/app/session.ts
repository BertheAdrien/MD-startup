// Profil choisi sur l'écran d'accueil (pas de login). Mémorisé dans le navigateur si possible.
import { signal } from '@angular/core'

function lire(): number | null {
  try {
    return Number(localStorage.getItem('membreId')) || null
  } catch {
    return null
  }
}

export const membreId = signal<number | null>(lire())

export function choisirMembre(id: number | null) {
  membreId.set(id)
  try {
    if (id === null) localStorage.removeItem('membreId')
    else localStorage.setItem('membreId', String(id))
  } catch {
    // stockage indisponible (navigation privée) : on garde juste le signal
  }
}
