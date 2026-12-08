// Appels au backend + types du contrat (docs/api.md) + petits utilitaires d'affichage.
import { environment } from '../environments/environment'

// ---------- types du contrat ----------

export type Couleur = { r: number; g: number; b: number }
export type Role = 'gerant' | 'acteur'
export type Recurrence =
  | { type: 'aucune' }
  | { type: 'intervalle'; nbJours: number } // tous les N jours
  | { type: 'semaine'; jours: number[] } // 1 = lundi … 7 = dimanche

export type Membre = { id: number; nom: string; role: Role }
export type TachePredefinie = { id: string; nom: string; couleurSuggeree: Couleur }
export type Tache = {
  id: number
  predefinieId: string
  nom: string
  couleur: Couleur
  recurrence: Recurrence
  statut: 'a_faire' | 'faite'
  faitePar: number | null
  faiteA: string | null
  prochaineLe: string | null // AAAA-MM-JJ : jour où une tâche répétitive faite redevient à faire
}
export type Foyer = { id: number; nom: string; membres: Membre[]; taches: Tache[]; tacheCouranteId: number | null }
export type EtatObjet = { id: number | null; r: number; g: number; b: number; v: number }

// ---------- appels ----------

export const urlBackend = environment.apiUrl || `http://${location.hostname}:3000`

export class ErreurApi extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function appel<T>(methode: 'GET' | 'POST' | 'DELETE', chemin: string, corps?: unknown): Promise<T> {
  let reponse: Response
  try {
    reponse = await fetch(urlBackend + chemin, {
      method: methode,
      headers: corps === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    })
  } catch {
    throw new ErreurApi(0, `Backend injoignable (${urlBackend})`)
  }
  const donnees = reponse.status === 204 ? null : await reponse.json().catch(() => null)
  if (!reponse.ok) throw new ErreurApi(reponse.status, donnees?.erreur ?? `Erreur ${reponse.status}`)
  return donnees as T
}

export const api = {
  tachesPredefinies: () => appel<TachePredefinie[]>('GET', '/taches-predefinies'),
  foyer: () => appel<Foyer>('GET', '/foyer'),
  creerFoyer: (nom: string, membres: { nom: string; role: Role }[]) =>
    appel<Foyer>('POST', '/foyer', { nom, membres }),
  ajouterTache: (predefinieId: string, couleur: Couleur, recurrence: Recurrence) =>
    appel<Tache>('POST', '/foyer/taches', { predefinieId, couleur, recurrence }),
  etatObjet: () => appel<EtatObjet>('GET', '/objet/etat'),
  suivant: () => appel<EtatObjet>('POST', '/objet/suivant'),
  precedent: () => appel<EtatObjet>('POST', '/objet/precedent'),
  annonce: () => appel<{ texte: string }>('POST', '/objet/annonce'),
  valider: (tacheId: number, membreId: number) => appel<Tache>('POST', `/taches/${tacheId}/valider`, { membreId }),
  remettre: (tacheId: number, membreId: number) => appel<Tache>('POST', `/taches/${tacheId}/remettre`, { membreId }),
  supprimer: (tacheId: number, membreId: number) => appel<null>('DELETE', `/taches/${tacheId}`, { membreId }),
  reset: () => appel<Foyer>('POST', '/reset'),
}

export function messageErreur(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

// ---------- affichage ----------

export const rgb = (c: Couleur) => `rgb(${c.r}, ${c.g}, ${c.b})`

export const versHex = (c: Couleur) =>
  '#' + [c.r, c.g, c.b].map((n) => n.toString(16).padStart(2, '0')).join('')

export const depuisHex = (hex: string): Couleur => ({
  r: parseInt(hex.slice(1, 3), 16),
  g: parseInt(hex.slice(3, 5), 16),
  b: parseInt(hex.slice(5, 7), 16),
})

export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

/** « Une fois », « Tous les jours », « Tous les 3 jours », « Tous les lundis et jeudis »… */
export function libelleRecurrence(r: Recurrence): string {
  if (r.type === 'intervalle') return r.nbJours === 1 ? 'Tous les jours' : `Tous les ${r.nbJours} jours`
  if (r.type === 'semaine') {
    if (r.jours.length === 7) return 'Tous les jours'
    const noms = r.jours.map((j) => JOURS[j - 1] + 's')
    return 'Tous les ' + (noms.length === 1 ? noms[0] : noms.slice(0, -1).join(', ') + ' et ' + noms.at(-1))
  }
  return 'Une fois'
}

/** « demain », « jeudi 10/12 » à partir d'une date AAAA-MM-JJ. */
export function jourProchain(jour: string): string {
  const d = new Date(jour + 'T12:00:00')
  const demain = new Date()
  demain.setDate(demain.getDate() + 1)
  if (d.toDateString() === demain.toDateString()) return 'demain'
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: '2-digit' })
}

export function nomMembre(foyer: Foyer, id: number | null): string {
  return foyer.membres.find((m) => m.id === id)?.nom ?? '?'
}

/** « 11:02 » si c'est aujourd'hui, sinon « 10/12 11:02 ». */
export function heure(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString()
    ? h
    : `${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} ${h}`
}
