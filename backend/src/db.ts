// Stockage SQLite (node:sqlite, intégré à Node 22+) et logique métier.
// Plusieurs foyers. Chaque membre a un jeton secret (contenu dans son QR code) qui l'identifie :
// toutes les fonctions reçoivent le membre déjà identifié (voir `membreParJeton`) et n'agissent que sur son foyer.
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { FICHES_DE_BASE, FOYER_DEMO, TACHES_PREDEFINIES, pointsPonderes, type Couleur, type Difficulte, type Role } from './donnees'
import { jourLocal, lireRecurrence, prochainJour, type Recurrence } from './recurrence'

export class ErreurApi extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

/** Membre identifié par son jeton (posé sur la requête par le middleware). */
export type Identite = { id: number; foyerId: number; role: Role }

export type Membre = {
  id: number
  nom: string
  role: Role
  points: number // total des points gagnés
  minutes: number // total du temps gagné (minutes)
  nbTaches: number // nombre de tâches validées
  jeton?: string // visible uniquement par le gérant (pour afficher les QR codes)
}
export type Tache = {
  id: number
  predefinieId: string
  nom: string
  couleur: Couleur
  recurrence: Recurrence
  minutes: number | null // temps gagné, facultatif
  points: number // points de base
  difficulte: Difficulte
  pointsGagnes: number // points de base × coefficient de la difficulté : ce que gagne celui qui la fait
  statut: 'a_faire' | 'faite'
  faitePar: number | null
  faiteA: string | null
  prochaineLe: string | null // AAAA-MM-JJ : jour où une tâche répétitive faite redevient à faire
}
export type Foyer = { id: number; nom: string; membres: Membre[]; taches: Tache[]; tacheCouranteId: number | null }
export type EtatObjet = { id: number | null; r: number; g: number; b: number; v: number }
export type ReglagesTache = {
  couleur: Couleur
  recurrence: Recurrence
  minutes: number | null
  points: number
  difficulte: Difficulte
}
/** Fiche d'info du foyer (conseils), consultable dans l'appli ou via son QR code imprimé. */
export type Fiche = { id: number; titre: string; predefinieId: string | null; conseils: string[] }
export type ContenuFiche = { titre: string; predefinieId: string | null; conseils: string[] }

type FoyerLigne = { id: number; nom: string; tache_courante_id: number | null; v: number }
type TacheLigne = {
  id: number
  foyer_id: number
  predefinie_id: string
  nom: string
  r: number
  g: number
  b: number
  recurrence: string // JSON
  minutes: number | null
  points: number
  difficulte: Difficulte
  statut: 'a_faire' | 'faite'
  faite_par: number | null
  faite_a: string | null
}

const db = new DatabaseSync(process.env.DB_FILE ?? 'menage.db')
db.exec('PRAGMA foreign_keys = ON')

// Base de la version mono-foyer (avant le 9 décembre) : incompatible, on repart de zéro.
const colonnesMembre = db.prepare('PRAGMA table_info(membre)').all() as { name: string }[]
if (colonnesMembre.length > 0 && !colonnesMembre.some((c) => c.name === 'jeton')) {
  console.log('Ancienne base mono-foyer détectée : elle est vidée.')
  db.exec('DROP TABLE IF EXISTS tache; DROP TABLE IF EXISTS membre; DROP TABLE IF EXISTS foyer;')
}

db.exec(`
  CREATE TABLE IF NOT EXISTS foyer (
    id INTEGER PRIMARY KEY,
    nom TEXT NOT NULL,
    tache_courante_id INTEGER,
    v INTEGER NOT NULL DEFAULT 0,
    cree_a TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS membre (
    id INTEGER PRIMARY KEY,
    foyer_id INTEGER NOT NULL REFERENCES foyer(id) ON DELETE CASCADE,
    nom TEXT NOT NULL,
    role TEXT NOT NULL,
    jeton TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS tache (
    id INTEGER PRIMARY KEY,
    foyer_id INTEGER NOT NULL REFERENCES foyer(id) ON DELETE CASCADE,
    predefinie_id TEXT NOT NULL,
    nom TEXT NOT NULL,
    r INTEGER NOT NULL,
    g INTEGER NOT NULL,
    b INTEGER NOT NULL,
    recurrence TEXT NOT NULL DEFAULT '{"type":"aucune"}',
    minutes INTEGER,
    points INTEGER NOT NULL DEFAULT 0,
    statut TEXT NOT NULL DEFAULT 'a_faire',
    faite_par INTEGER,
    faite_a TEXT,
    UNIQUE (foyer_id, predefinie_id)
  );
  -- Historique des validations : sert aux scores (points, temps gagné) et à l'analyse des tests utilisateurs.
  CREATE TABLE IF NOT EXISTS validation (
    id INTEGER PRIMARY KEY,
    foyer_id INTEGER NOT NULL REFERENCES foyer(id) ON DELETE CASCADE,
    tache_id INTEGER NOT NULL,
    membre_id INTEGER NOT NULL,
    points INTEGER NOT NULL,
    minutes INTEGER,
    a TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS fiche (
    id INTEGER PRIMARY KEY,
    foyer_id INTEGER NOT NULL REFERENCES foyer(id) ON DELETE CASCADE,
    titre TEXT NOT NULL,
    conseils TEXT NOT NULL -- JSON : string[]
  );
`)

// Colonne ajoutée le 9 décembre (pénibilité) : les bases existantes la reçoivent avec « moyen ».
const colonnesTache = db.prepare('PRAGMA table_info(tache)').all() as { name: string }[]
if (!colonnesTache.some((c) => c.name === 'difficulte')) {
  db.exec("ALTER TABLE tache ADD COLUMN difficulte TEXT NOT NULL DEFAULT 'moyen'")
}
// Colonnes ajoutées le 9 décembre (soir) : fiche liée à une tâche de base, et foyers ayant déjà reçu les fiches de base.
if (!(db.prepare('PRAGMA table_info(fiche)').all() as { name: string }[]).some((c) => c.name === 'predefinie_id')) {
  db.exec('ALTER TABLE fiche ADD COLUMN predefinie_id TEXT')
}
if (!(db.prepare('PRAGMA table_info(foyer)').all() as { name: string }[]).some((c) => c.name === 'fiches_creees')) {
  db.exec('ALTER TABLE foyer ADD COLUMN fiches_creees INTEGER NOT NULL DEFAULT 0')
  // Foyers qui ont déjà leurs fiches (créés avant cette migration) : pas de doublon, et on relie les fiches de base à leur tâche.
  db.exec('UPDATE foyer SET fiches_creees = 1 WHERE id IN (SELECT foyer_id FROM fiche)')
  const relier = db.prepare('UPDATE fiche SET predefinie_id = ? WHERE titre = ? AND predefinie_id IS NULL')
  for (const f of FICHES_DE_BASE) relier.run(f.predefinieId, f.titre)
}

/** Ajoute les fiches de base à un foyer (une seule fois : si le gérant les retire, elles ne reviennent pas). */
function creerFichesDeBase(foyerId: number) {
  const fiche = db.prepare('INSERT INTO fiche (foyer_id, titre, predefinie_id, conseils) VALUES (?, ?, ?, ?)')
  for (const f of FICHES_DE_BASE) fiche.run(foyerId, f.titre, f.predefinieId, JSON.stringify(f.conseils))
  db.prepare('UPDATE foyer SET fiches_creees = 1 WHERE id = ?').run(foyerId)
}
// Foyers créés avant les fiches : ils les reçoivent au démarrage.
for (const { id } of db.prepare('SELECT id FROM foyer WHERE fiches_creees = 0').all() as { id: number }[]) {
  creerFichesDeBase(id)
}

const nouveauJeton = () => randomBytes(18).toString('base64url')
const maintenant = () => new Date().toISOString()

function transaction<T>(fn: () => T): T {
  db.exec('BEGIN')
  try {
    const r = fn()
    db.exec('COMMIT')
    return r
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

// ---------- identification ----------

export function membreParJeton(jeton: string): Identite | null {
  const m = db.prepare('SELECT id, foyer_id, role FROM membre WHERE jeton = ?').get(jeton) as
    | { id: number; foyer_id: number; role: Role }
    | undefined
  return m ? { id: m.id, foyerId: m.foyer_id, role: m.role } : null
}

function exigerGerant(moi: Identite, action: string) {
  if (moi.role !== 'gerant') throw new ErreurApi(403, `Seul le gérant peut ${action}`)
}

// ---------- lectures ----------

function foyerLigne(foyerId: number): FoyerLigne {
  const f = db.prepare('SELECT * FROM foyer WHERE id = ?').get(foyerId) as FoyerLigne | undefined
  if (!f) throw new ErreurApi(404, 'Foyer introuvable')
  return f
}

function versTache(l: TacheLigne): Tache {
  const recurrence = lireRecurrence(l.recurrence)
  return {
    id: l.id,
    predefinieId: l.predefinie_id,
    nom: l.nom,
    couleur: { r: l.r, g: l.g, b: l.b },
    recurrence,
    minutes: l.minutes,
    points: l.points,
    difficulte: l.difficulte,
    pointsGagnes: pointsPonderes(l.points, l.difficulte),
    statut: l.statut,
    faitePar: l.faite_par,
    faiteA: l.faite_a,
    prochaineLe: l.statut === 'faite' && l.faite_a ? prochainJour(recurrence, l.faite_a) : null,
  }
}

/** Tâche du foyer `foyerId` (404 si elle n'existe pas ou appartient à un autre foyer). */
function tacheDuFoyer(foyerId: number, id: number): TacheLigne {
  const t = db.prepare('SELECT * FROM tache WHERE id = ? AND foyer_id = ?').get(id, foyerId) as TacheLigne | undefined
  if (!t) throw new ErreurApi(404, `Tâche inconnue : ${id}`)
  return t
}

/** Ids des tâches à faire du foyer, dans l'ordre : c'est la boucle parcourue par l'objet. */
function idsBoucle(foyerId: number): number[] {
  const lignes = db
    .prepare("SELECT id FROM tache WHERE foyer_id = ? AND statut = 'a_faire' ORDER BY id")
    .all(foyerId) as { id: number }[]
  return lignes.map((l) => l.id)
}

function changerCourante(foyerId: number, id: number | null) {
  db.prepare('UPDATE foyer SET tache_courante_id = ? WHERE id = ?').run(id, foyerId)
}

/** L'objet était éteint (rien à faire) : il affiche la première tâche disponible. */
function rallumerSiEteint(foyerId: number) {
  if (foyerLigne(foyerId).tache_courante_id === null) changerCourante(foyerId, idsBoucle(foyerId)[0] ?? null)
}

export function lireFoyer(moi: Identite): Foyer {
  const f = foyerLigne(moi.foyerId)
  const lignes = db
    .prepare(
      `SELECT m.id, m.nom, m.role, m.jeton,
              COALESCE(SUM(v.points), 0) AS points, COALESCE(SUM(v.minutes), 0) AS minutes, COUNT(v.id) AS nbTaches
       FROM membre m LEFT JOIN validation v ON v.membre_id = m.id
       WHERE m.foyer_id = ? GROUP BY m.id ORDER BY m.id`,
    )
    .all(moi.foyerId) as (Membre & { jeton: string })[]
  const membres = lignes.map(({ jeton, ...m }) => (moi.role === 'gerant' ? { ...m, jeton } : m))
  const taches = (db.prepare('SELECT * FROM tache WHERE foyer_id = ? ORDER BY id').all(moi.foyerId) as TacheLigne[]).map(
    versTache,
  )
  return { id: f.id, nom: f.nom, membres, taches, tacheCouranteId: f.tache_courante_id }
}

// ---------- foyer et membres ----------

/** Crée un foyer et son gérant. Renvoie le jeton du gérant (son téléphone est aussitôt identifié). */
export function creerFoyer(nom: string, gerant: string): { jeton: string; moi: Identite } {
  return transaction(() => {
    const f = db.prepare('INSERT INTO foyer (nom, cree_a) VALUES (?, ?)').run(nom, maintenant())
    const foyerId = Number(f.lastInsertRowid)
    const jeton = nouveauJeton()
    const m = db.prepare("INSERT INTO membre (foyer_id, nom, role, jeton) VALUES (?, ?, 'gerant', ?)").run(foyerId, gerant, jeton)
    creerFichesDeBase(foyerId)
    return { jeton, moi: { id: Number(m.lastInsertRowid), foyerId, role: 'gerant' as Role } }
  })
}

export function ajouterMembre(moi: Identite, nom: string, role: Role): Membre {
  exigerGerant(moi, 'ajouter un membre')
  const res = db
    .prepare('INSERT INTO membre (foyer_id, nom, role, jeton) VALUES (?, ?, ?, ?)')
    .run(moi.foyerId, nom, role, nouveauJeton())
  return lireFoyer(moi).membres.find((m) => m.id === Number(res.lastInsertRowid))!
}

function membreDuFoyer(moi: Identite, id: number) {
  const m = db.prepare('SELECT id, role FROM membre WHERE id = ? AND foyer_id = ?').get(id, moi.foyerId) as
    | { id: number; role: Role }
    | undefined
  if (!m) throw new ErreurApi(404, `Membre inconnu : ${id}`)
  return m
}

/** Nouveau jeton : l'ancien QR code ne fonctionne plus. */
export function regenererJeton(moi: Identite, id: number): Membre {
  exigerGerant(moi, 'régénérer un QR code')
  membreDuFoyer(moi, id)
  db.prepare('UPDATE membre SET jeton = ? WHERE id = ?').run(nouveauJeton(), id)
  return lireFoyer(moi).membres.find((m) => m.id === id)!
}

/** Le gérant nomme un autre membre gérant, ou lui retire ce rôle. Il reste toujours au moins un gérant. */
export function changerRole(moi: Identite, id: number, role: Role): Membre {
  exigerGerant(moi, "changer le rôle d'un membre")
  const m = membreDuFoyer(moi, id)
  if (m.role === 'gerant' && role === 'acteur') {
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM membre WHERE foyer_id = ? AND role = 'gerant'").get(moi.foyerId) as { n: number }
    if (n <= 1) throw new ErreurApi(409, 'Il faut au moins un gérant dans le foyer')
  }
  db.prepare('UPDATE membre SET role = ? WHERE id = ?').run(role, id)
  return lireFoyer(moi).membres.find((x) => x.id === id)!
}

export function supprimerMembre(moi: Identite, id: number) {
  exigerGerant(moi, 'retirer un membre')
  membreDuFoyer(moi, id)
  if (id === moi.id) throw new ErreurApi(409, 'Le gérant ne peut pas se retirer lui-même')
  db.prepare('DELETE FROM membre WHERE id = ?').run(id)
}

// ---------- tâches ----------

/** Une couleur ne sert qu'à une tâche par foyer (sinon on ne sait plus quelle tâche l'objet affiche). */
function verifierCouleurLibre(foyerId: number, c: Couleur, sauf: number | null) {
  const prise = db
    .prepare('SELECT nom FROM tache WHERE foyer_id = ? AND r = ? AND g = ? AND b = ? AND id IS NOT ?')
    .get(foyerId, c.r, c.g, c.b, sauf) as { nom: string } | undefined
  if (prise) throw new ErreurApi(409, `Cette couleur est déjà utilisée par « ${prise.nom} »`)
}

export function ajouterTache(moi: Identite, predefinieId: string, reglages: ReglagesTache): Tache {
  exigerGerant(moi, 'ajouter une tâche')
  const predefinie = TACHES_PREDEFINIES.find((t) => t.id === predefinieId)
  if (!predefinie) throw new ErreurApi(400, `Tâche prédéfinie inconnue : ${predefinieId}`)
  if (db.prepare('SELECT id FROM tache WHERE foyer_id = ? AND predefinie_id = ?').get(moi.foyerId, predefinieId)) {
    throw new ErreurApi(409, 'Cette tâche est déjà dans le foyer')
  }
  const { couleur, recurrence, minutes, points, difficulte } = reglages
  verifierCouleurLibre(moi.foyerId, couleur, null)
  const res = db
    .prepare(
      'INSERT INTO tache (foyer_id, predefinie_id, nom, r, g, b, recurrence, minutes, points, difficulte) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .run(moi.foyerId, predefinieId, predefinie.nom, couleur.r, couleur.g, couleur.b, JSON.stringify(recurrence), minutes, points, difficulte)
  rallumerSiEteint(moi.foyerId)
  return versTache(tacheDuFoyer(moi.foyerId, Number(res.lastInsertRowid)))
}

/** Le gérant modifie une tâche (couleur, répétition, temps gagné, points, difficulté). */
export function modifierTache(moi: Identite, id: number, reglages: Partial<ReglagesTache>): Tache {
  exigerGerant(moi, 'modifier une tâche')
  const t = tacheDuFoyer(moi.foyerId, id)
  const c = reglages.couleur ?? { r: t.r, g: t.g, b: t.b }
  verifierCouleurLibre(moi.foyerId, c, id)
  db.prepare('UPDATE tache SET r = ?, g = ?, b = ?, recurrence = ?, minutes = ?, points = ?, difficulte = ? WHERE id = ?').run(
    c.r,
    c.g,
    c.b,
    reglages.recurrence ? JSON.stringify(reglages.recurrence) : t.recurrence,
    reglages.minutes !== undefined ? reglages.minutes : t.minutes,
    reglages.points ?? t.points,
    reglages.difficulte ?? t.difficulte,
    id,
  )
  return versTache(tacheDuFoyer(moi.foyerId, id))
}

/** Le gérant retire une tâche du foyer. */
export function supprimerTache(moi: Identite, id: number) {
  exigerGerant(moi, 'retirer une tâche')
  tacheDuFoyer(moi.foyerId, id)
  const f = foyerLigne(moi.foyerId)
  db.prepare('DELETE FROM tache WHERE id = ?').run(id)
  if (f.tache_courante_id === id) passerApres(moi.foyerId, id)
}

/** Valide une tâche pour `membreId` (badge NFC sur l'objet, ou le membre lui-même depuis son téléphone). */
export function validerTache(moi: Identite, id: number, membreId: number): Tache {
  const t = tacheDuFoyer(moi.foyerId, id)
  membreDuFoyer(moi, membreId)
  if (t.statut === 'faite') throw new ErreurApi(409, 'Tâche déjà faite')
  const a = maintenant()
  transaction(() => {
    db.prepare("UPDATE tache SET statut = 'faite', faite_par = ?, faite_a = ? WHERE id = ?").run(membreId, a, id)
    db.prepare('INSERT INTO validation (foyer_id, tache_id, membre_id, points, minutes, a) VALUES (?, ?, ?, ?, ?, ?)').run(
      moi.foyerId,
      id,
      membreId,
      pointsPonderes(t.points, t.difficulte),
      t.minutes,
      a,
    )
    db.prepare('UPDATE foyer SET v = v + 1 WHERE id = ?').run(moi.foyerId)
    if (foyerLigne(moi.foyerId).tache_courante_id === id) passerApres(moi.foyerId, id)
  })
  return versTache(tacheDuFoyer(moi.foyerId, id))
}

/** La tâche `id` vient de sortir de la boucle alors que l'objet l'affichait : il passe à la suivante disponible. */
function passerApres(foyerId: number, id: number) {
  const ids = idsBoucle(foyerId)
  changerCourante(foyerId, ids.find((x) => x > id) ?? ids[0] ?? null)
}

function remettre(foyerId: number, id: number) {
  db.prepare("UPDATE tache SET statut = 'a_faire', faite_par = NULL, faite_a = NULL WHERE id = ?").run(id)
  rallumerSiEteint(foyerId)
}

/** Action manuelle du gérant : la tâche revient à faire, et la validation est annulée (points retirés). */
export function remettreAFaire(moi: Identite, id: number): Tache {
  exigerGerant(moi, 'remettre une tâche à faire')
  const t = tacheDuFoyer(moi.foyerId, id)
  if (t.statut === 'a_faire') throw new ErreurApi(409, 'Tâche déjà à faire')
  transaction(() => {
    db.prepare('DELETE FROM validation WHERE tache_id = ? AND a = ?').run(id, t.faite_a)
    remettre(moi.foyerId, id)
  })
  return versTache(tacheDuFoyer(moi.foyerId, id))
}

/**
 * Tâches répétitives : appelé avant chaque requête (pas de tâche planifiée).
 * Une tâche faite redevient « à faire » quand on atteint son prochain jour (voir recurrence.ts).
 * Les points gagnés restent acquis.
 */
export function renouvelerRecurrentes() {
  const aujourdhui = jourLocal(new Date())
  const faites = db.prepare("SELECT * FROM tache WHERE statut = 'faite'").all() as TacheLigne[]
  for (const t of faites) {
    const prochain = prochainJour(lireRecurrence(t.recurrence), t.faite_a!)
    if (prochain !== null && prochain <= aujourdhui) remettre(t.foyer_id, t.id)
  }
}

// ---------- fiches d'info (lecture : tous les membres ; écriture : gérant) ----------

type FicheLigne = { id: number; foyer_id: number; titre: string; predefinie_id: string | null; conseils: string }

const versFiche = (l: FicheLigne): Fiche => ({
  id: l.id,
  titre: l.titre,
  predefinieId: l.predefinie_id,
  conseils: JSON.parse(l.conseils) as string[],
})

export function lireFiches(moi: Identite): Fiche[] {
  return (db.prepare('SELECT * FROM fiche WHERE foyer_id = ? ORDER BY id').all(moi.foyerId) as FicheLigne[]).map(versFiche)
}

export function lireFiche(moi: Identite, id: number): Fiche {
  const l = db.prepare('SELECT * FROM fiche WHERE id = ? AND foyer_id = ?').get(id, moi.foyerId) as FicheLigne | undefined
  if (!l) throw new ErreurApi(404, `Fiche inconnue : ${id}`)
  return versFiche(l)
}

export function ajouterFiche(moi: Identite, c: ContenuFiche): Fiche {
  exigerGerant(moi, 'ajouter une fiche')
  const res = db
    .prepare('INSERT INTO fiche (foyer_id, titre, predefinie_id, conseils) VALUES (?, ?, ?, ?)')
    .run(moi.foyerId, c.titre, c.predefinieId, JSON.stringify(c.conseils))
  return lireFiche(moi, Number(res.lastInsertRowid))
}

export function modifierFiche(moi: Identite, id: number, c: Partial<ContenuFiche>): Fiche {
  exigerGerant(moi, 'modifier une fiche')
  const f = lireFiche(moi, id)
  db.prepare('UPDATE fiche SET titre = ?, predefinie_id = ?, conseils = ? WHERE id = ?').run(
    c.titre ?? f.titre,
    c.predefinieId !== undefined ? c.predefinieId : f.predefinieId,
    JSON.stringify(c.conseils ?? f.conseils),
    id,
  )
  return lireFiche(moi, id)
}

export function supprimerFiche(moi: Identite, id: number) {
  exigerGerant(moi, 'retirer une fiche')
  lireFiche(moi, id)
  db.prepare('DELETE FROM fiche WHERE id = ?').run(id)
}

// ---------- objet (celui du foyer du membre) ----------

export function etatObjet(moi: Identite): EtatObjet {
  const f = foyerLigne(moi.foyerId)
  const t = f.tache_courante_id === null ? undefined : (db.prepare('SELECT * FROM tache WHERE id = ?').get(f.tache_courante_id) as TacheLigne | undefined)
  if (!t) return { id: null, r: 0, g: 0, b: 0, v: f.v }
  return { id: t.id, r: t.r, g: t.g, b: t.b, v: f.v }
}

/** Boutons avancer (+1) / reculer (-1) : se déplace dans la boucle des tâches à faire. */
export function deplacer(moi: Identite, sens: 1 | -1): EtatObjet {
  const f = foyerLigne(moi.foyerId)
  const ids = idsBoucle(moi.foyerId)
  let courante: number | null = null
  if (ids.length > 0) {
    const i = f.tache_courante_id === null ? -1 : ids.indexOf(f.tache_courante_id)
    courante = i === -1 ? ids[0] : ids[(i + sens + ids.length) % ids.length]
  }
  changerCourante(moi.foyerId, courante)
  return etatObjet(moi)
}

export function texteAnnonce(moi: Identite): string {
  const { id } = etatObjet(moi)
  const t = id === null ? undefined : tacheDuFoyer(moi.foyerId, id)
  return t ? `Tâche à faire : ${t.nom}` : 'Toutes les tâches sont faites, bravo !'
}

// ---------- démo ----------

/** Crée un nouveau foyer pré-rempli (pour un testeur). Renvoie le jeton de la gérante. */
export function creerFoyerDemo(): { jeton: string; moi: Identite } {
  const cree = creerFoyer(FOYER_DEMO.nom, FOYER_DEMO.gerant)
  for (const nom of FOYER_DEMO.acteurs) ajouterMembre(cree.moi, nom, 'acteur')
  for (const { predefinieId, recurrence } of FOYER_DEMO.taches) {
    const p = TACHES_PREDEFINIES.find((t) => t.id === predefinieId)!
    ajouterTache(cree.moi, p.id, {
      couleur: p.couleurSuggeree,
      recurrence,
      minutes: p.minutesSuggerees,
      points: p.pointsSuggeres,
      difficulte: p.difficulteSuggeree,
    })
  }
  return cree
}
