import { Routes } from '@angular/router'
import { Accueil } from './pages/accueil'
import { CreerFoyer } from './pages/creer-foyer'
import { Gerant } from './pages/gerant'
import { Taches } from './pages/taches'

export const routes: Routes = [
  { path: '', component: Accueil, title: 'Tâches maison' },
  { path: 'foyer/nouveau', component: CreerFoyer, title: 'Nouveau foyer' },
  { path: 'gerant', component: Gerant, title: 'Gérant' },
  { path: 'taches', component: Taches, title: 'Tâches du jour' },
  // Chargé à la demande : Three.js n'alourdit pas le reste de l'app
  { path: 'objet', loadComponent: () => import('./pages/simulateur').then((m) => m.Simulateur), title: 'Objet' },
  { path: '**', redirectTo: '' },
]
