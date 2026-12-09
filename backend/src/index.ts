import './env'
import os from 'node:os'
import express, { type NextFunction, type Request, type Response } from 'express'
import cors from 'cors'
import { DIFFICULTES, TACHES_PREDEFINIES, type Couleur, type Difficulte, type Role } from './donnees'
import { AUCUNE, validerRecurrence } from './recurrence'
import {
  ErreurApi,
  ajouterFiche,
  ajouterMembre,
  ajouterTache,
  changerRole,
  creerFoyer,
  creerFoyerDemo,
  deplacer,
  etatObjet,
  lireFiche,
  lireFiches,
  lireFoyer,
  membreParJeton,
  modifierFiche,
  modifierTache,
  regenererJeton,
  remettreAFaire,
  renouvelerRecurrentes,
  supprimerFiche,
  supprimerMembre,
  supprimerTache,
  texteAnnonce,
  validerTache,
  type ContenuFiche,
  type Identite,
  type ReglagesTache,
} from './db'

const app = express()
app.use(cors()) // ouvert : proto
app.use(express.json())

// Avant chaque requête : les tâches répétitives dont la période est passée redeviennent « à faire ».
app.use((_req, _res, next) => {
  renouvelerRecurrentes()
  next()
})

// ---------- identification : en-tête X-Membre = jeton du membre (contenu dans son QR code) ----------

function moi(req: Request): Identite {
  const jeton = req.get('X-Membre')
  if (!jeton) throw new ErreurApi(401, 'En-tête X-Membre manquant : scanne ton QR code')
  const m = membreParJeton(jeton)
  if (!m) throw new ErreurApi(401, 'QR code invalide ou remplacé : demande un nouveau QR code au gérant')
  return m
}

// ---------- validation des corps de requête ----------

function texte(v: unknown, message: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new ErreurApi(400, message)
  return v.trim().slice(0, 60)
}

function estCouleur(c: unknown): c is Couleur {
  const ok = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 255
  return typeof c === 'object' && c !== null && ok((c as Couleur).r) && ok((c as Couleur).g) && ok((c as Couleur).b)
}

function entier(v: unknown, min: number, max: number) {
  return Number.isInteger(v) && (v as number) >= min && (v as number) <= max
}

/** Lit les réglages d'une tâche ; `partiel` = seulement les champs présents (modification). */
function reglages(corps: Record<string, unknown>, partiel: boolean): Partial<ReglagesTache> {
  const r: Partial<ReglagesTache> = {}
  if (corps.couleur !== undefined || !partiel) {
    if (!estCouleur(corps.couleur)) throw new ErreurApi(400, 'Couleur invalide : { r, g, b } entiers entre 0 et 255')
    r.couleur = corps.couleur
  }
  if (corps.recurrence !== undefined) {
    const rec = validerRecurrence(corps.recurrence)
    if (!rec) throw new ErreurApi(400, 'Récurrence invalide (voir docs/api.md)')
    r.recurrence = rec
  } else if (!partiel) r.recurrence = AUCUNE
  if (corps.minutes !== undefined) {
    if (corps.minutes !== null && !entier(corps.minutes, 1, 600)) throw new ErreurApi(400, 'minutes : entier entre 1 et 600, ou null')
    r.minutes = corps.minutes as number | null
  } else if (!partiel) r.minutes = null
  if (corps.points !== undefined) {
    if (!entier(corps.points, 0, 1000)) throw new ErreurApi(400, 'points : entier entre 0 et 1000')
    r.points = corps.points as number
  } else if (!partiel) r.points = 0
  if (corps.difficulte !== undefined) {
    if (!DIFFICULTES.includes(corps.difficulte as Difficulte)) throw new ErreurApi(400, 'difficulte : "facile", "moyen" ou "difficile"')
    r.difficulte = corps.difficulte as Difficulte
  } else if (!partiel) r.difficulte = 'moyen'
  return r
}

/** Lit le contenu d'une fiche ; `partiel` = seulement les champs présents (modification). */
function contenuFiche(corps: Record<string, unknown>, partiel: boolean): Partial<ContenuFiche> {
  const c: Partial<ContenuFiche> = {}
  if (corps.titre !== undefined || !partiel) c.titre = texte(corps.titre, 'Le titre de la fiche est obligatoire')
  if (corps.predefinieId !== undefined) {
    const p = corps.predefinieId
    if (p !== null && !TACHES_PREDEFINIES.some((t) => t.id === p)) throw new ErreurApi(400, `Tâche de base inconnue : ${p}`)
    c.predefinieId = p as string | null
  } else if (!partiel) c.predefinieId = null
  if (corps.conseils !== undefined || !partiel) {
    if (!Array.isArray(corps.conseils) || !corps.conseils.every((x) => typeof x === 'string')) {
      throw new ErreurApi(400, 'conseils : liste de textes')
    }
    c.conseils = (corps.conseils as string[])
      .map((x) => x.trim().slice(0, 300))
      .filter((x) => x !== '')
      .slice(0, 30)
  }
  return c
}

const idRoute = (req: Request) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw new ErreurApi(404, `Identifiant invalide : ${req.params.id}`)
  return id
}

// ---------- routes publiques (voir docs/api.md) ----------

app.get('/taches-predefinies', (_req, res) => {
  res.json(TACHES_PREDEFINIES)
})

app.post('/foyers', (req, res) => {
  const nom = texte(req.body?.nom, 'Le nom du foyer est obligatoire')
  const gerant = texte(req.body?.gerant, 'Le prénom du gérant est obligatoire')
  const { jeton, moi } = creerFoyer(nom, gerant)
  res.status(201).json({ jeton, foyer: lireFoyer(moi) })
})

app.post('/foyers/demo', (_req, res) => {
  const { jeton, moi } = creerFoyerDemo()
  res.status(201).json({ jeton, foyer: lireFoyer(moi) })
})

// ---------- routes du membre identifié ----------

app.get('/moi', (req, res) => {
  const m = moi(req)
  const foyer = lireFoyer(m)
  res.json({ membre: foyer.membres.find((x) => x.id === m.id), foyer })
})

app.get('/foyer', (req, res) => {
  res.json(lireFoyer(moi(req)))
})

app.post('/foyer/membres', (req, res) => {
  const nom = texte(req.body?.nom, 'Le prénom est obligatoire')
  const role: Role = req.body?.role === 'gerant' ? 'gerant' : 'acteur'
  res.status(201).json(ajouterMembre(moi(req), nom, role))
})

app.patch('/foyer/membres/:id', (req, res) => {
  const role = req.body?.role
  if (role !== 'gerant' && role !== 'acteur') throw new ErreurApi(400, 'Rôle invalide : "gerant" ou "acteur"')
  res.json(changerRole(moi(req), idRoute(req), role))
})

app.post('/foyer/membres/:id/regenerer', (req, res) => {
  res.json(regenererJeton(moi(req), idRoute(req)))
})

app.delete('/foyer/membres/:id', (req, res) => {
  supprimerMembre(moi(req), idRoute(req))
  res.status(204).end()
})

app.post('/foyer/taches', (req, res) => {
  const predefinieId = req.body?.predefinieId
  if (typeof predefinieId !== 'string') throw new ErreurApi(400, 'predefinieId est obligatoire')
  res.status(201).json(ajouterTache(moi(req), predefinieId, reglages(req.body, false) as ReglagesTache))
})

app.patch('/taches/:id', (req, res) => {
  res.json(modifierTache(moi(req), idRoute(req), reglages(req.body ?? {}, true)))
})

app.delete('/taches/:id', (req, res) => {
  supprimerTache(moi(req), idRoute(req))
  res.status(204).end()
})

app.post('/taches/:id/valider', (req, res) => {
  const m = moi(req)
  // Avec membreId : badge NFC posé sur l'objet (le simulateur). Sans : validation depuis le téléphone, réservée au gérant.
  if (req.body?.membreId === undefined && m.role !== 'gerant') {
    throw new ErreurApi(403, "Seul le gérant peut valider depuis son téléphone : passe ta carte sur l'objet")
  }
  const membreId = req.body?.membreId ?? m.id
  if (!Number.isInteger(membreId)) throw new ErreurApi(400, 'membreId doit être un entier')
  res.json(validerTache(m, idRoute(req), membreId))
})

app.post('/taches/:id/remettre', (req, res) => {
  res.json(remettreAFaire(moi(req), idRoute(req)))
})

app.get('/foyer/fiches', (req, res) => {
  res.json(lireFiches(moi(req)))
})

app.post('/foyer/fiches', (req, res) => {
  res.status(201).json(ajouterFiche(moi(req), contenuFiche(req.body ?? {}, false) as ContenuFiche))
})

app.get('/fiches/:id', (req, res) => {
  res.json(lireFiche(moi(req), idRoute(req)))
})

app.patch('/fiches/:id', (req, res) => {
  res.json(modifierFiche(moi(req), idRoute(req), contenuFiche(req.body ?? {}, true)))
})

app.delete('/fiches/:id', (req, res) => {
  supprimerFiche(moi(req), idRoute(req))
  res.status(204).end()
})

app.get('/objet/etat', (req, res) => {
  res.json(etatObjet(moi(req)))
})

app.post('/objet/suivant', (req, res) => {
  res.json(deplacer(moi(req), 1))
})

app.post('/objet/precedent', (req, res) => {
  res.json(deplacer(moi(req), -1))
})

app.post('/objet/annonce', (req, res) => {
  res.json({ texte: texteAnnonce(moi(req)) })
})

// ---------- erreurs ----------

app.use((_req, res) => {
  res.status(404).json({ erreur: 'Route inconnue' })
})

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ErreurApi) {
    res.status(err.status).json({ erreur: err.message })
  } else if (err instanceof SyntaxError) {
    res.status(400).json({ erreur: 'JSON invalide' })
  } else {
    console.error(err)
    res.status(500).json({ erreur: 'Erreur serveur' })
  }
})

// ---------- démarrage ----------

const port = Number(process.env.PORT ?? 3000)
app.listen(port, '0.0.0.0', () => {
  console.log(`Backend prêt sur http://localhost:${port}`)
  for (const adresses of Object.values(os.networkInterfaces())) {
    for (const a of adresses ?? []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`  réseau local : http://${a.address}:${port}`)
    }
  }
})
