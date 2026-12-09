// Données en dur : liste des tâches prédéfinies et foyer de démo (voir docs/api.md).

export type Couleur = { r: number; g: number; b: number }
export type Role = 'gerant' | 'acteur'
import type { Recurrence } from './recurrence'

export type TachePredefinie = {
  id: string
  nom: string
  couleurSuggeree: Couleur
  minutesSuggerees: number // temps gagné par le gérant quand quelqu'un d'autre la fait
  pointsSuggeres: number
}

export const TACHES_PREDEFINIES: TachePredefinie[] = [
  { id: 'vaisselle', nom: 'Faire la vaisselle', couleurSuggeree: { r: 0, g: 120, b: 255 }, minutesSuggerees: 15, pointsSuggeres: 10 },
  { id: 'poubelles', nom: 'Sortir les poubelles', couleurSuggeree: { r: 255, g: 140, b: 0 }, minutesSuggerees: 5, pointsSuggeres: 5 },
  { id: 'linge', nom: 'Étendre le linge', couleurSuggeree: { r: 180, g: 0, b: 255 }, minutesSuggerees: 10, pointsSuggeres: 10 },
  { id: 'aspirateur', nom: "Passer l'aspirateur", couleurSuggeree: { r: 255, g: 0, b: 60 }, minutesSuggerees: 25, pointsSuggeres: 20 },
  { id: 'lit', nom: 'Faire son lit', couleurSuggeree: { r: 255, g: 220, b: 0 }, minutesSuggerees: 3, pointsSuggeres: 3 },
  { id: 'table', nom: 'Mettre la table', couleurSuggeree: { r: 0, g: 220, b: 200 }, minutesSuggerees: 5, pointsSuggeres: 5 },
  { id: 'plantes', nom: 'Arroser les plantes', couleurSuggeree: { r: 120, g: 255, b: 0 }, minutesSuggerees: 5, pointsSuggeres: 5 },
  { id: 'chat', nom: 'Nourrir le chat', couleurSuggeree: { r: 255, g: 100, b: 180 }, minutesSuggerees: 3, pointsSuggeres: 3 },
  { id: 'courses', nom: 'Ranger les courses', couleurSuggeree: { r: 255, g: 255, b: 255 }, minutesSuggerees: 15, pointsSuggeres: 10 },
  { id: 'sdb', nom: 'Nettoyer la salle de bain', couleurSuggeree: { r: 0, g: 255, b: 120 }, minutesSuggerees: 30, pointsSuggeres: 25 },
]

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
