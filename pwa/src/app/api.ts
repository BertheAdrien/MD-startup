// Appels au backend + types du contrat (docs/api.md) + petits utilitaires d'affichage.
import { environment } from '../environments/environment'
import { jeton } from './session'

// ---------- types du contrat ----------

export type Couleur = { r: number; g: number; b: number }
export type Role = 'gerant' | 'acteur'
export type Difficulte = 'facile' | 'moyen' | 'difficile' // libellés et barème de points : difficultes.ts
export type Recurrence =
  | { type: 'aucune' }
  | { type: 'intervalle'; nbJours: number } // tous les N jours
  | { type: 'semaine'; jours: number[] } // 1 = lundi … 7 = dimanche

export type Membre = {
  id: number
  nom: string
  role: Role
  points: number // total des points gagnés
  minutes: number // total du temps gagné
  nbTaches: number
  jeton?: string // présent seulement pour le gérant (QR codes)
}
export type TachePredefinie = {
  id: string
  nom: string
  couleurSuggeree: Couleur
  minutesSuggerees: number
  pointsSuggeres: number
  difficulteSuggeree: Difficulte
}
/** Réglages d'une tâche choisis par le gérant. */
export type ReglagesTache = {
  couleur: Couleur
  recurrence: Recurrence
  minutes: number | null
  points: number
  difficulte: Difficulte
}
export type Tache = {
  id: number
  predefinieId: string
  nom: string
  couleur: Couleur
  recurrence: Recurrence
  minutes: number | null // temps gagné (facultatif)
  points: number // points de base
  difficulte: Difficulte
  pointsGagnes: number // points de base × coefficient de la difficulté
  statut: 'a_faire' | 'faite'
  faitePar: number | null
  faiteA: string | null
  prochaineLe: string | null // AAAA-MM-JJ : jour où une tâche répétitive faite redevient à faire
}
export type Foyer = { id: number; nom: string; membres: Membre[]; taches: Tache[]; tacheCouranteId: number | null }
/** Fiche d'info du foyer (conseils), consultable dans l'appli ou via son QR code imprimé. */
/** predefinieId : tâche de base à laquelle la fiche se rattache (lien « Conseils » sur cette tâche). */
export type Fiche = { id: number; titre: string; predefinieId: string | null; conseils: string[] }
export type ContenuFiche = { titre: string; predefinieId: string | null; conseils: string[] }
export type EtatObjet = { id: number | null; r: number; g: number; b: number; v: number }

// ---------- appels ----------

export const urlBackend = environment.apiUrl || `http://${location.hostname}:3000`

export class ErreurApi extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function appel<T>(methode: 'GET' | 'POST' | 'PATCH' | 'DELETE', chemin: string, corps?: unknown): Promise<T> {
  const entetes: Record<string, string> = {}
  if (corps !== undefined) entetes['Content-Type'] = 'application/json'
  const j = jeton()
  if (j) entetes['X-Membre'] = j // identifie le membre (et donc son foyer)
  let reponse: Response
  try {
    reponse = await fetch(urlBackend + chemin, {
      method: methode,
      headers: entetes,
      body: corps === undefined ? undefined : JSON.stringify(corps),
    })
  } catch {
    throw new ErreurApi(0, `Backend injoignable (${urlBackend})`)
  }
  const donnees = reponse.status === 204 ? null : await reponse.json().catch(() => null)
  if (!reponse.ok) throw new ErreurApi(reponse.status, donnees?.erreur ?? `Erreur ${reponse.status}`)
  return donnees as T
}

export type Session = { jeton: string; foyer: Foyer }

export const api = {
  tachesPredefinies: () => appel<TachePredefinie[]>('GET', '/taches-predefinies'),
  creerFoyer: (nom: string, gerant: string) => appel<Session>('POST', '/foyers', { nom, gerant }),
  creerFoyerDemo: () => appel<Session>('POST', '/foyers/demo'),
  moi: () => appel<{ membre: Membre; foyer: Foyer }>('GET', '/moi'),
  foyer: () => appel<Foyer>('GET', '/foyer'),
  ajouterMembre: (nom: string) => appel<Membre>('POST', '/foyer/membres', { nom }),
  changerRole: (membreId: number, role: Role) => appel<Membre>('PATCH', `/foyer/membres/${membreId}`, { role }),
  regenerer: (membreId: number) => appel<Membre>('POST', `/foyer/membres/${membreId}/regenerer`),
  supprimerMembre: (membreId: number) => appel<null>('DELETE', `/foyer/membres/${membreId}`),
  ajouterTache: (predefinieId: string, r: ReglagesTache) => appel<Tache>('POST', '/foyer/taches', { predefinieId, ...r }),
  modifierTache: (tacheId: number, r: Partial<ReglagesTache>) => appel<Tache>('PATCH', `/taches/${tacheId}`, r),
  supprimer: (tacheId: number) => appel<null>('DELETE', `/taches/${tacheId}`),
  /** Avec membreId : badge sur l'objet, ou le gérant qui valide pour quelqu'un. Sans : le gérant l'a faite lui-même. */
  valider: (tacheId: number, membreId?: number) => appel<Tache>('POST', `/taches/${tacheId}/valider`, { membreId }),
  remettre: (tacheId: number) => appel<Tache>('POST', `/taches/${tacheId}/remettre`),
  fiches: () => appel<Fiche[]>('GET', '/foyer/fiches'),
  fiche: (id: number) => appel<Fiche>('GET', `/fiches/${id}`),
  ajouterFiche: (c: ContenuFiche) => appel<Fiche>('POST', '/foyer/fiches', c),
  modifierFiche: (id: number, c: Partial<ContenuFiche>) => appel<Fiche>('PATCH', `/fiches/${id}`, c),
  supprimerFiche: (id: number) => appel<null>('DELETE', `/fiches/${id}`),
  etatObjet: () => appel<EtatObjet>('GET', '/objet/etat'),
  suivant: () => appel<EtatObjet>('POST', '/objet/suivant'),
  precedent: () => appel<EtatObjet>('POST', '/objet/precedent'),
  annonce: () => appel<{ texte: string }>('POST', '/objet/annonce'),
}

/** Lien contenu dans le QR code d'un membre. Le jeton est après le # : il n'est pas envoyé au serveur web. */
export const lienInvitation = (j: string) => `${location.origin}/app/rejoindre#${j}`

/** Lien contenu dans le QR code d'une fiche (sticker à coller sur l'appareil). */
export const lienFiche = (id: number) => `${location.origin}/app/fiches/${id}`

/** « 1 h 15 », « 25 min » */
export function duree(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`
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
