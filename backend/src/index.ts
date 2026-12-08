import './env'
import os from 'node:os'
import express, { type NextFunction, type Request, type Response } from 'express'
import cors from 'cors'
import { TACHES_PREDEFINIES, type Couleur } from './donnees'
import { AUCUNE, validerRecurrence } from './recurrence'
import {
  ErreurApi,
  ajouterTache,
  creerFoyer,
  deplacer,
  etatObjet,
  lireFoyer,
  remettreAFaire,
  renouvelerRecurrentes,
  supprimerTache,
  reset,
  texteAnnonce,
  validerTache,
} from './db'

const app = express()
app.use(cors()) // ouvert : proto en réseau local
app.use(express.json())

// Avant chaque requête : les tâches répétitives dont la période est passée redeviennent « à faire ».
app.use((_req, _res, next) => {
  renouvelerRecurrentes()
  next()
})

// ---------- validation des corps de requête ----------

function estCouleur(c: unknown): c is Couleur {
  const ok = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 255
  return typeof c === 'object' && c !== null && ok((c as Couleur).r) && ok((c as Couleur).g) && ok((c as Couleur).b)
}

// ---------- routes (voir docs/api.md) ----------

app.get('/taches-predefinies', (_req, res) => {
  res.json(TACHES_PREDEFINIES)
})

app.post('/foyer', (req, res) => {
  const { nom, membres } = req.body ?? {}
  if (typeof nom !== 'string' || nom.trim() === '') throw new ErreurApi(400, 'Le nom du foyer est obligatoire')
  if (!Array.isArray(membres) || membres.length === 0) throw new ErreurApi(400, 'Il faut au moins un membre')
  for (const m of membres) {
    if (typeof m?.nom !== 'string' || m.nom.trim() === '') throw new ErreurApi(400, 'Chaque membre doit avoir un nom')
    if (m.role !== 'gerant' && m.role !== 'acteur') throw new ErreurApi(400, 'Rôle invalide : "gerant" ou "acteur"')
  }
  if (!membres.some((m) => m.role === 'gerant')) throw new ErreurApi(400, 'Il faut au moins un gérant')

  res.status(201).json(creerFoyer(nom.trim(), membres.map((m) => ({ nom: m.nom.trim(), role: m.role }))))
})

app.get('/foyer', (_req, res) => {
  res.json(lireFoyer())
})

app.post('/foyer/taches', (req, res) => {
  const { predefinieId, couleur } = req.body ?? {}
  if (typeof predefinieId !== 'string') throw new ErreurApi(400, 'predefinieId est obligatoire')
  if (!estCouleur(couleur)) throw new ErreurApi(400, 'Couleur invalide : { r, g, b } entiers entre 0 et 255')
  const recurrence = req.body.recurrence === undefined ? AUCUNE : validerRecurrence(req.body.recurrence)
  if (!recurrence) throw new ErreurApi(400, 'Récurrence invalide (voir docs/api.md)')
  res.status(201).json(ajouterTache(predefinieId, couleur, recurrence))
})

app.get('/objet/etat', (_req, res) => {
  res.json(etatObjet())
})

app.post('/objet/suivant', (_req, res) => {
  res.json(deplacer(1))
})

app.post('/objet/precedent', (_req, res) => {
  res.json(deplacer(-1))
})

app.post('/objet/annonce', (_req, res) => {
  res.json({ texte: texteAnnonce() })
})

app.post('/taches/:id/valider', (req, res) => {
  const id = Number(req.params.id)
  const membreId = req.body?.membreId
  if (!Number.isInteger(id)) throw new ErreurApi(404, `Tâche inconnue : ${req.params.id}`)
  if (!Number.isInteger(membreId)) throw new ErreurApi(400, 'membreId est obligatoire')
  res.json(validerTache(id, membreId))
})

app.post('/taches/:id/remettre', (req, res) => {
  const id = Number(req.params.id)
  const membreId = req.body?.membreId
  if (!Number.isInteger(id)) throw new ErreurApi(404, `Tâche inconnue : ${req.params.id}`)
  if (!Number.isInteger(membreId)) throw new ErreurApi(400, 'membreId est obligatoire')
  res.json(remettreAFaire(id, membreId))
})

app.delete('/taches/:id', (req, res) => {
  const id = Number(req.params.id)
  const membreId = req.body?.membreId
  if (!Number.isInteger(id)) throw new ErreurApi(404, `Tâche inconnue : ${req.params.id}`)
  if (!Number.isInteger(membreId)) throw new ErreurApi(400, 'membreId est obligatoire')
  supprimerTache(id, membreId)
  res.status(204).end()
})

app.post('/reset', (_req, res) => {
  res.json(reset())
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
  // Adresses à mettre dans la PWA et l'objet le jour de la démo
  for (const adresses of Object.values(os.networkInterfaces())) {
    for (const a of adresses ?? []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`  réseau local : http://${a.address}:${port}`)
    }
  }
})
