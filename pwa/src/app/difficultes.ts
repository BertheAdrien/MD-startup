import type { Difficulte } from './api'

/**
 * Pénibilité d'une tâche : elle multiplie ses points de base (le calcul fait foi côté backend, `pointsGagnes`).
 * Copie de backend/src/donnees.ts (COEF_DIFFICULTE) : à changer aux deux endroits si le pôle Data ajuste le barème.
 */
export const DIFFICULTES: { id: Difficulte; libelle: string; coef: number }[] = [
  { id: 'facile', libelle: 'Facile', coef: 1 },
  { id: 'moyen', libelle: 'Moyen', coef: 1.25 },
  { id: 'difficile', libelle: 'Difficile', coef: 1.5 },
]

const trouver = (d: Difficulte) => DIFFICULTES.find((x) => x.id === d)

export const libelleDifficulte = (d: Difficulte) => trouver(d)?.libelle ?? d
export const coefDifficulte = (d: Difficulte) => trouver(d)?.coef ?? 1
/** « ×1,25 », « ×1,5 » ; vide pour ×1. */
export const texteCoef = (d: Difficulte) => (coefDifficulte(d) === 1 ? '' : '×' + String(coefDifficulte(d)).replace('.', ','))
/** Aperçu des points gagnés (même arrondi que le backend). */
export const pointsPonderes = (points: number, d: Difficulte) => Math.round(points * coefDifficulte(d))
