// Données en dur : liste des tâches prédéfinies et foyer de démo (voir docs/api.md).

export type Couleur = { r: number; g: number; b: number }
export type Role = 'gerant' | 'acteur'
import type { Recurrence } from './recurrence'

export type TachePredefinie = { id: string; nom: string; couleurSuggeree: Couleur }

export const TACHES_PREDEFINIES: TachePredefinie[] = [
  { id: 'vaisselle', nom: 'Faire la vaisselle', couleurSuggeree: { r: 0, g: 120, b: 255 } },
  { id: 'poubelles', nom: 'Sortir les poubelles', couleurSuggeree: { r: 255, g: 140, b: 0 } },
  { id: 'linge', nom: 'Étendre le linge', couleurSuggeree: { r: 180, g: 0, b: 255 } },
  { id: 'aspirateur', nom: "Passer l'aspirateur", couleurSuggeree: { r: 255, g: 0, b: 60 } },
  { id: 'lit', nom: 'Faire son lit', couleurSuggeree: { r: 255, g: 220, b: 0 } },
  { id: 'table', nom: 'Mettre la table', couleurSuggeree: { r: 0, g: 220, b: 200 } },
  { id: 'plantes', nom: 'Arroser les plantes', couleurSuggeree: { r: 120, g: 255, b: 0 } },
  { id: 'chat', nom: 'Nourrir le chat', couleurSuggeree: { r: 255, g: 100, b: 180 } },
]

export const FOYER_DEMO = {
  nom: 'Famille Martin',
  membres: [
    { nom: 'Claire', role: 'gerant' as Role },
    { nom: 'Léo', role: 'acteur' as Role },
    { nom: 'Inès', role: 'acteur' as Role },
  ],
  taches: [
    { predefinieId: 'vaisselle', recurrence: { type: 'intervalle', nbJours: 1 } as Recurrence }, // tous les jours
    { predefinieId: 'poubelles', recurrence: { type: 'semaine', jours: [1, 4] } as Recurrence }, // lundi et jeudi
    { predefinieId: 'linge', recurrence: { type: 'aucune' } as Recurrence },
    { predefinieId: 'aspirateur', recurrence: { type: 'intervalle', nbJours: 3 } as Recurrence }, // tous les 3 jours
    { predefinieId: 'lit', recurrence: { type: 'intervalle', nbJours: 1 } as Recurrence },
  ],
}
