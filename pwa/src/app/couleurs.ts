import { versHex, type Couleur } from './api'

/**
 * Couleurs proposées pour les tâches (pas de sélecteur libre), choisies pour rester distinguables
 * avec un daltonisme : palette Okabe-Ito (les 7 premières) complétée par la palette « muted » de Paul Tol.
 * 24 couleurs : les 16 premières sont les plus distinguables, les 8 dernières servent de réserve.
 * Une couleur ne peut servir qu'à une tâche par foyer (vérifié aussi par le backend).
 * Les couleurs suggérées des tâches de base (backend/src/donnees.ts) en font partie.
 */
export const PALETTE: { nom: string; couleur: Couleur }[] = [
  // Okabe-Ito
  { nom: 'Orange', couleur: { r: 230, g: 159, b: 0 } },
  { nom: 'Bleu ciel', couleur: { r: 86, g: 180, b: 233 } },
  { nom: 'Vert bleuté', couleur: { r: 0, g: 158, b: 115 } },
  { nom: 'Jaune', couleur: { r: 240, g: 228, b: 66 } },
  { nom: 'Bleu', couleur: { r: 0, g: 114, b: 178 } },
  { nom: 'Vermillon', couleur: { r: 213, g: 94, b: 0 } },
  { nom: 'Rose violacé', couleur: { r: 204, g: 121, b: 167 } },
  // Paul Tol (muted)
  { nom: 'Indigo', couleur: { r: 51, g: 34, b: 136 } },
  { nom: 'Cyan pâle', couleur: { r: 136, g: 204, b: 238 } },
  { nom: 'Sarcelle', couleur: { r: 68, g: 170, b: 153 } },
  { nom: 'Vert forêt', couleur: { r: 17, g: 119, b: 51 } },
  { nom: 'Olive', couleur: { r: 153, g: 153, b: 51 } },
  { nom: 'Sable', couleur: { r: 221, g: 204, b: 119 } },
  { nom: 'Vieux rose', couleur: { r: 204, g: 102, b: 119 } },
  { nom: 'Bordeaux', couleur: { r: 136, g: 34, b: 85 } },
  { nom: 'Blanc', couleur: { r: 255, g: 255, b: 255 } },
  // Réserve pour plus tard (palettes « vibrant » et « light » de Paul Tol) : moins faciles à distinguer
  // des précédentes avec un daltonisme, d'où leur place en fin de liste.
  { nom: 'Magenta', couleur: { r: 238, g: 51, b: 119 } },
  { nom: 'Rouge', couleur: { r: 204, g: 51, b: 17 } },
  { nom: 'Rose pâle', couleur: { r: 255, g: 170, b: 187 } },
  { nom: 'Poire', couleur: { r: 187, g: 204, b: 51 } },
  { nom: 'Pêche', couleur: { r: 238, g: 136, b: 102 } },
  { nom: 'Prune', couleur: { r: 170, g: 51, b: 119 } },
  { nom: 'Bleu lavande', couleur: { r: 119, g: 170, b: 221 } },
  { nom: 'Gris', couleur: { r: 187, g: 187, b: 187 } },
]

export const HEX_PALETTE = PALETTE.map((c) => versHex(c.couleur))

/** La couleur suggérée si elle est libre, sinon la première couleur libre de la palette. */
export function couleurLibre(suggeree: string, prises: string[]): string {
  if (!prises.includes(suggeree)) return suggeree
  return HEX_PALETTE.find((h) => !prises.includes(h)) ?? suggeree
}
