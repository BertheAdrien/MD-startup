// Tâches répétitives : format, validation et calcul du prochain jour où la tâche redevient « à faire ».
// Tous les calculs se font en jours calendaires, dans le fuseau du PC qui fait tourner le backend.

export type Recurrence =
  | { type: 'aucune' }
  | { type: 'intervalle'; nbJours: number } // tous les N jours (1 = tous les jours)
  | { type: 'semaine'; jours: number[] } // jours de la semaine : 1 = lundi … 7 = dimanche

export const AUCUNE: Recurrence = { type: 'aucune' }

/** Vérifie et normalise une récurrence reçue dans une requête. Renvoie null si invalide. */
export function validerRecurrence(r: unknown): Recurrence | null {
  if (typeof r !== 'object' || r === null) return null
  const o = r as Record<string, unknown>
  if (o.type === 'aucune') return AUCUNE
  if (o.type === 'intervalle') {
    const n = o.nbJours
    return Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 365
      ? { type: 'intervalle', nbJours: n as number }
      : null
  }
  if (o.type === 'semaine') {
    if (!Array.isArray(o.jours) || o.jours.length === 0) return null
    if (!o.jours.every((j) => Number.isInteger(j) && j >= 1 && j <= 7)) return null
    return { type: 'semaine', jours: [...new Set(o.jours as number[])].sort((a, b) => a - b) }
  }
  return null
}

/** Lit la colonne SQLite (JSON). Accepte aussi les anciennes valeurs texte. */
export function lireRecurrence(texte: string): Recurrence {
  if (texte === 'quotidienne') return { type: 'intervalle', nbJours: 1 }
  if (texte === 'hebdomadaire') return { type: 'intervalle', nbJours: 7 }
  try {
    return validerRecurrence(JSON.parse(texte)) ?? AUCUNE
  } catch {
    return AUCUNE
  }
}

/** Date locale au format AAAA-MM-JJ (comparable comme une chaîne). */
export const jourLocal = (d: Date) => d.toLocaleDateString('fr-CA')

/** 1 = lundi … 7 = dimanche */
const jourSemaine = (d: Date) => ((d.getDay() + 6) % 7) + 1

/** Jour (AAAA-MM-JJ) où une tâche faite à `faiteA` redevient « à faire », ou null si elle n'est pas répétitive. */
export function prochainJour(r: Recurrence, faiteA: string): string | null {
  const d = new Date(faiteA)
  d.setHours(12, 0, 0, 0) // midi : évite les surprises au changement d'heure
  if (r.type === 'intervalle') {
    d.setDate(d.getDate() + r.nbJours)
    return jourLocal(d)
  }
  if (r.type === 'semaine') {
    for (let k = 1; k <= 7; k++) {
      d.setDate(d.getDate() + 1)
      if (r.jours.includes(jourSemaine(d))) return jourLocal(d)
    }
  }
  return null
}
