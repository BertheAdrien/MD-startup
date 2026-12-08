// Stockage SQLite (node:sqlite, intégré à Node 22+) et logique métier.
// Un seul foyer à la fois : POST /foyer et /reset vident tout et recommencent.
import { DatabaseSync } from 'node:sqlite'
import { FOYER_DEMO, TACHES_PREDEFINIES, type Couleur, type Recurrence, type Role } from './donnees'

export class ErreurApi extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export type Membre = { id: number; nom: string; role: Role }
export type Tache = {
  id: number
  predefinieId: string
  nom: string
  couleur: Couleur
  recurrence: Recurrence
  statut: 'a_faire' | 'faite'
  faitePar: number | null
  faiteA: string | null
}
export type Foyer = { id: number; nom: string; membres: Membre[]; taches: Tache[]; tacheCouranteId: number | null }
export type EtatObjet = { id: number | null; r: number; g: number; b: number; v: number }

type FoyerLigne = { id: number; nom: string; tache_courante_id: number | null; v: number }
type TacheLigne = {
  id: number
  predefinie_id: string
  nom: string
  r: number
  g: number
  b: number
  recurrence: Recurrence
  statut: 'a_faire' | 'faite'
  faite_par: number | null
  faite_a: string | null
}

const db = new DatabaseSync(process.env.DB_FILE ?? 'menage.db')

db.exec(`
  CREATE TABLE IF NOT EXISTS foyer (
    id INTEGER PRIMARY KEY,
    nom TEXT NOT NULL,
    tache_courante_id INTEGER,
    v INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS membre (
    id INTEGER PRIMARY KEY,
    nom TEXT NOT NULL,
    role TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS tache (
    id INTEGER PRIMARY KEY,
    predefinie_id TEXT NOT NULL UNIQUE,
    nom TEXT NOT NULL,
    r INTEGER NOT NULL,
    g INTEGER NOT NULL,
    b INTEGER NOT NULL,
    recurrence TEXT NOT NULL DEFAULT 'aucune',
    statut TEXT NOT NULL DEFAULT 'a_faire',
    faite_par INTEGER,
    faite_a TEXT
  );
`)

// Base créée avant l'ajout des tâches répétitives : on ajoute la colonne manquante.
const colonnes = db.prepare('PRAGMA table_info(tache)').all() as { name: string }[]
if (!colonnes.some((c) => c.name === 'recurrence')) {
  db.exec("ALTER TABLE tache ADD COLUMN recurrence TEXT NOT NULL DEFAULT 'aucune'")
}

// ---------- lectures ----------

function foyerLigne(): FoyerLigne | undefined {
  return db.prepare('SELECT * FROM foyer LIMIT 1').get() as FoyerLigne | undefined
}

function foyerObligatoire(): FoyerLigne {
  const f = foyerLigne()
  if (!f) throw new ErreurApi(404, 'Aucun foyer créé')
  return f
}

function versTache(l: TacheLigne): Tache {
  return {
    id: l.id,
    predefinieId: l.predefinie_id,
    nom: l.nom,
    couleur: { r: l.r, g: l.g, b: l.b },
    recurrence: l.recurrence,
    statut: l.statut,
    faitePar: l.faite_par,
    faiteA: l.faite_a,
  }
}

function tacheParId(id: number): TacheLigne | undefined {
  return db.prepare('SELECT * FROM tache WHERE id = ?').get(id) as TacheLigne | undefined
}

/** Ids des tâches à faire, dans l'ordre : c'est la boucle parcourue par l'objet. */
function idsBoucle(): number[] {
  const lignes = db.prepare("SELECT id FROM tache WHERE statut = 'a_faire' ORDER BY id").all() as { id: number }[]
  return lignes.map((l) => l.id)
}

function changerCourante(id: number | null) {
  db.prepare('UPDATE foyer SET tache_courante_id = ?').run(id)
}

export function lireFoyer(): Foyer {
  const f = foyerObligatoire()
  const membres = db.prepare('SELECT id, nom, role FROM membre ORDER BY id').all() as Membre[]
  const taches = (db.prepare('SELECT * FROM tache ORDER BY id').all() as TacheLigne[]).map(versTache)
  return { id: f.id, nom: f.nom, membres, taches, tacheCouranteId: f.tache_courante_id }
}

// ---------- foyer ----------

export function creerFoyer(nom: string, membres: { nom: string; role: Role }[]): Foyer {
  db.exec('BEGIN')
  try {
    db.exec('DELETE FROM tache; DELETE FROM membre; DELETE FROM foyer;')
    db.prepare('INSERT INTO foyer (id, nom, tache_courante_id, v) VALUES (1, ?, NULL, 0)').run(nom)
    const insert = db.prepare('INSERT INTO membre (nom, role) VALUES (?, ?)')
    for (const m of membres) insert.run(m.nom, m.role)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  return lireFoyer()
}

export function ajouterTache(predefinieId: string, couleur: Couleur, recurrence: Recurrence = 'aucune'): Tache {
  const f = foyerObligatoire()
  const predefinie = TACHES_PREDEFINIES.find((t) => t.id === predefinieId)
  if (!predefinie) throw new ErreurApi(400, `Tâche prédéfinie inconnue : ${predefinieId}`)
  if (db.prepare('SELECT id FROM tache WHERE predefinie_id = ?').get(predefinieId)) {
    throw new ErreurApi(409, 'Cette tâche est déjà dans le foyer')
  }

  const res = db
    .prepare('INSERT INTO tache (predefinie_id, nom, r, g, b, recurrence) VALUES (?, ?, ?, ?, ?, ?)')
    .run(predefinieId, predefinie.nom, couleur.r, couleur.g, couleur.b, recurrence)
  const id = Number(res.lastInsertRowid)

  // L'objet était éteint (rien à faire) : il affiche la première tâche disponible.
  if (f.tache_courante_id === null) changerCourante(idsBoucle()[0] ?? null)

  return versTache(tacheParId(id)!)
}

// ---------- objet ----------

export function etatObjet(): EtatObjet {
  const f = foyerLigne()
  if (!f) return { id: null, r: 0, g: 0, b: 0, v: 0 }
  const t = f.tache_courante_id === null ? undefined : tacheParId(f.tache_courante_id)
  if (!t) return { id: null, r: 0, g: 0, b: 0, v: f.v }
  return { id: t.id, r: t.r, g: t.g, b: t.b, v: f.v }
}

/** Boutons avancer (+1) / reculer (-1) : se déplace dans la boucle des tâches à faire. */
export function deplacer(sens: 1 | -1): EtatObjet {
  const f = foyerLigne()
  if (!f) return etatObjet()
  const ids = idsBoucle()
  let courante: number | null = null
  if (ids.length > 0) {
    const i = f.tache_courante_id === null ? -1 : ids.indexOf(f.tache_courante_id)
    courante = i === -1 ? ids[0] : ids[(i + sens + ids.length) % ids.length]
  }
  changerCourante(courante)
  return etatObjet()
}

export function texteAnnonce(): string {
  const { id } = etatObjet()
  const t = id === null ? undefined : tacheParId(id)
  return t ? `Tâche à faire : ${t.nom}` : 'Toutes les tâches sont faites, bravo !'
}

export function validerTache(id: number, membreId: number): Tache {
  const f = foyerObligatoire()
  const t = tacheParId(id)
  if (!t) throw new ErreurApi(404, `Tâche inconnue : ${id}`)
  if (!db.prepare('SELECT id FROM membre WHERE id = ?').get(membreId)) {
    throw new ErreurApi(400, `Membre inconnu : ${membreId}`)
  }
  if (t.statut === 'faite') throw new ErreurApi(409, 'Tâche déjà faite')

  db.prepare("UPDATE tache SET statut = 'faite', faite_par = ?, faite_a = ? WHERE id = ?").run(
    membreId,
    new Date().toISOString(),
    id,
  )
  db.prepare('UPDATE foyer SET v = v + 1').run()

  // La tâche sort de la boucle : si l'objet l'affichait, il passe à la suivante disponible.
  if (f.tache_courante_id === id) {
    const ids = idsBoucle()
    changerCourante(ids.find((x) => x > id) ?? ids[0] ?? null)
  }

  return versTache(tacheParId(id)!)
}

// ---------- remise à faire ----------

/** Remet une tâche faite à « à faire » : elle revient dans la boucle de l'objet. */
function remettre(id: number) {
  db.prepare("UPDATE tache SET statut = 'a_faire', faite_par = NULL, faite_a = NULL WHERE id = ?").run(id)
  // L'objet était éteint (tout était fait) : il affiche la première tâche disponible.
  const f = foyerLigne()
  if (f && f.tache_courante_id === null) changerCourante(idsBoucle()[0] ?? null)
}

/** Action manuelle du gérant. */
export function remettreAFaire(id: number, membreId: number): Tache {
  foyerObligatoire()
  const t = tacheParId(id)
  if (!t) throw new ErreurApi(404, `Tâche inconnue : ${id}`)
  const membre = db.prepare('SELECT role FROM membre WHERE id = ?').get(membreId) as { role: Role } | undefined
  if (!membre) throw new ErreurApi(400, `Membre inconnu : ${membreId}`)
  if (membre.role !== 'gerant') throw new ErreurApi(403, 'Seul un gérant peut remettre une tâche à faire')
  if (t.statut === 'a_faire') throw new ErreurApi(409, 'Tâche déjà à faire')
  remettre(id)
  return versTache(tacheParId(id)!)
}

const UN_JOUR = 24 * 60 * 60 * 1000
const jourLocal = (d: Date) => d.toLocaleDateString('fr-CA') // AAAA-MM-JJ, fuseau du PC

/**
 * Tâches répétitives : appelé avant chaque requête (pas de tâche planifiée).
 * quotidienne → à refaire dès qu'on change de jour ; hebdomadaire → 7 jours après la validation.
 */
export function renouvelerRecurrentes() {
  const faites = db
    .prepare("SELECT * FROM tache WHERE statut = 'faite' AND recurrence != 'aucune'")
    .all() as TacheLigne[]
  const maintenant = new Date()
  for (const t of faites) {
    const faiteA = new Date(t.faite_a!)
    const aRefaire =
      t.recurrence === 'quotidienne'
        ? jourLocal(faiteA) !== jourLocal(maintenant)
        : maintenant.getTime() - faiteA.getTime() >= 7 * UN_JOUR
    if (aRefaire) remettre(t.id)
  }
}

// ---------- démo ----------

export function reset(): Foyer {
  creerFoyer(FOYER_DEMO.nom, FOYER_DEMO.membres)
  for (const { predefinieId, recurrence } of FOYER_DEMO.taches) {
    const p = TACHES_PREDEFINIES.find((t) => t.id === predefinieId)!
    ajouterTache(p.id, p.couleurSuggeree, recurrence)
  }
  return lireFoyer()
}

// Premier lancement (base vide) : on charge les données de démo.
if (!foyerLigne()) reset()
