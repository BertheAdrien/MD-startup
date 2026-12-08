import { Routes } from '@angular/router'
import { Accueil } from './pages/accueil'
import { CreerFoyer } from './pages/creer-foyer'
import { Gerant } from './pages/gerant'
import { Simulateur } from './pages/simulateur'
import { Taches } from './pages/taches'

export const routes: Routes = [
  { path: '', component: Accueil, title: 'Tâches maison' },
  { path: 'foyer/nouveau', component: CreerFoyer, title: 'Nouveau foyer' },
  { path: 'gerant', component: Gerant, title: 'Gérant' },
  { path: 'taches', component: Taches, title: 'Tâches du jour' },
  { path: 'objet', component: Simulateur, title: 'Objet' },
  { path: '**', redirectTo: '' },
]
