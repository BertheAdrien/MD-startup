// Identité du membre sur cet appareil : son jeton (reçu à la création du foyer ou en scannant son QR code).
// Pas de compte ni de mot de passe. Mémorisé dans le navigateur si possible.
import { signal } from '@angular/core'

const CLE = 'jeton'

function lire(): string | null {
  try {
    return localStorage.getItem(CLE)
  } catch {
    return null
  }
}

export const jeton = signal<string | null>(lire())

// Page démo : l'appli tourne aussi dans le téléphone simulé (iframe, même origine). Quand l'une des deux change
// d'identité (nouveau foyer de démo…), l'autre le voit via l'événement « storage ».
addEventListener('storage', (e) => {
  if (e.key === CLE) jeton.set(e.newValue)
})

export function enregistrerJeton(j: string | null) {
  jeton.set(j)
  try {
    if (j === null) localStorage.removeItem(CLE)
    else localStorage.setItem(CLE, j)
  } catch {
    // stockage indisponible (navigation privée) : on garde juste le signal
  }
}
