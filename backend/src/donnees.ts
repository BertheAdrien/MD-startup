// Données en dur : liste des tâches prédéfinies et foyer de démo (voir docs/api.md).

export type Couleur = { r: number; g: number; b: number }
export type Role = 'gerant' | 'acteur'
/** Pénibilité d'une tâche : multiplie ses points de base (copie côté PWA : pwa/src/app/difficultes.ts). */
export type Difficulte = 'facile' | 'moyen' | 'difficile'
export const COEF_DIFFICULTE: Record<Difficulte, number> = { facile: 1, moyen: 1.25, difficile: 1.5 }
export const DIFFICULTES = Object.keys(COEF_DIFFICULTE) as Difficulte[]
/** Points réellement gagnés en faisant la tâche. */
export const pointsPonderes = (points: number, d: Difficulte) => Math.round(points * COEF_DIFFICULTE[d])
import type { Recurrence } from './recurrence'

export type TachePredefinie = {
  id: string
  nom: string
  couleurSuggeree: Couleur
  minutesSuggerees: number // temps gagné par le gérant quand quelqu'un d'autre la fait
  pointsSuggeres: number
  difficulteSuggeree: Difficulte
  conseilsSuggeres: string[] // conseils proposés (le gérant les modifie dans les réglages de la tâche)
}

// Couleurs suggérées : toutes différentes, prises dans la palette adaptée au daltonisme de la PWA (pwa/src/app/couleurs.ts).
const LISTE_DE_BASE: Omit<TachePredefinie, 'conseilsSuggeres'>[] = [
  { id: 'vaisselle', nom: 'Faire la vaisselle', couleurSuggeree: { r: 0, g: 114, b: 178 }, minutesSuggerees: 15, pointsSuggeres: 10, difficulteSuggeree: 'moyen' },
  { id: 'poubelles', nom: 'Sortir les poubelles', couleurSuggeree: { r: 230, g: 159, b: 0 }, minutesSuggerees: 5, pointsSuggeres: 5, difficulteSuggeree: 'facile' },
  { id: 'linge', nom: 'Étendre le linge', couleurSuggeree: { r: 204, g: 121, b: 167 }, minutesSuggerees: 10, pointsSuggeres: 10, difficulteSuggeree: 'moyen' },
  { id: 'aspirateur', nom: "Passer l'aspirateur", couleurSuggeree: { r: 213, g: 94, b: 0 }, minutesSuggerees: 25, pointsSuggeres: 20, difficulteSuggeree: 'difficile' },
  { id: 'lit', nom: 'Faire son lit', couleurSuggeree: { r: 240, g: 228, b: 66 }, minutesSuggerees: 3, pointsSuggeres: 3, difficulteSuggeree: 'facile' },
  { id: 'table', nom: 'Mettre la table', couleurSuggeree: { r: 0, g: 158, b: 115 }, minutesSuggerees: 5, pointsSuggeres: 5, difficulteSuggeree: 'facile' },
  { id: 'plantes', nom: 'Arroser les plantes', couleurSuggeree: { r: 17, g: 119, b: 51 }, minutesSuggerees: 5, pointsSuggeres: 5, difficulteSuggeree: 'facile' },
  { id: 'chat', nom: 'Nourrir le chat', couleurSuggeree: { r: 221, g: 204, b: 119 }, minutesSuggerees: 3, pointsSuggeres: 3, difficulteSuggeree: 'facile' },
  { id: 'courses', nom: 'Ranger les courses', couleurSuggeree: { r: 255, g: 255, b: 255 }, minutesSuggerees: 15, pointsSuggeres: 10, difficulteSuggeree: 'moyen' },
  { id: 'sdb', nom: 'Nettoyer la salle de bain', couleurSuggeree: { r: 86, g: 180, b: 233 }, minutesSuggerees: 30, pointsSuggeres: 25, difficulteSuggeree: 'difficile' },
]

/**
 * Conseils proposés pour certaines tâches de base (consultables sur la page de la tâche, ou en scannant son QR code
 * collé sur l'appareil). `titre` = nom de l'ancienne fiche d'info, utilisé seulement pour reprendre les anciennes bases.
 */
export const CONSEILS_DE_BASE: { predefinieId: string; titre: string; conseils: string[] }[] = [
  {
    predefinieId: 'linge',
    titre: 'Machine à laver',
    conseils: [
      'Blanc (coton) : 40 °C suffit le plus souvent, 60 °C pour le linge de maison, les torchons et les draps.',
      'Couleurs : 30 °C, linge retourné, pour que les couleurs durent.',
      'Synthétiques et délicats : 30 °C, essorage doux.',
      'Laine et soie : programme laine, à froid ou 30 °C.',
      'Ne pas trier = risque de déteinte : séparer blancs, couleurs claires et couleurs foncées.',
      "Ne pas tasser : laisser une main de place en haut du tambour.",
      'Lessive : la dose indiquée sur le paquet suffit, en mettre plus ne lave pas mieux.',
    ],
  },
  {
    predefinieId: 'vaisselle',
    titre: 'Lave-vaisselle',
    conseils: [
      "Inutile de rincer : racler les restes dans la poubelle suffit.",
      "Programme éco : plus long, mais il consomme moins d'eau et d'électricité.",
      'À laver à la main : couteaux de cuisine, bois, fonte, cristal.',
      'Nettoyer le filtre une fois par mois.',
    ],
  },
  {
    predefinieId: 'poubelles',
    titre: 'Tri des déchets',
    conseils: [
      'Bac jaune : tous les emballages (plastique, métal, carton), sans les imbriquer.',
      'Verre : à la borne, sans bouchon ni couvercle.',
      'Restes alimentaires : composteur ou bac à biodéchets.',
      'Piles, ampoules, petits appareils : points de collecte en magasin.',
    ],
  },
]

export const TACHES_PREDEFINIES: TachePredefinie[] = LISTE_DE_BASE.map((t) => ({
  ...t,
  conseilsSuggeres: CONSEILS_DE_BASE.find((c) => c.predefinieId === t.id)?.conseils ?? [],
}))

export const FOYER_DEMO = {
  nom: 'Famille Martin',
  gerant: 'Claire',
  acteurs: ['Léo', 'Inès'],
  taches: [
    { predefinieId: 'vaisselle', recurrence: { type: 'intervalle', nbJours: 1 } as Recurrence }, // tous les jours
    { predefinieId: 'poubelles', recurrence: { type: 'semaine', jours: [1, 4] } as Recurrence }, // lundi et jeudi
    { predefinieId: 'linge', recurrence: { type: 'aucune' } as Recurrence },
    { predefinieId: 'aspirateur', recurrence: { type: 'intervalle', nbJours: 3 } as Recurrence }, // tous les 3 jours
    { predefinieId: 'lit', recurrence: { type: 'intervalle', nbJours: 1 } as Recurrence },
  ],
}
