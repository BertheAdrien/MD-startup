import { Routes } from '@angular/router'
import { MARQUE } from './marque'
import { Accueil } from './pages/accueil'
import { CreerFoyer } from './pages/creer-foyer'
import { Design } from './pages/design'
import { Gerant } from './pages/gerant'
import { Rejoindre } from './pages/rejoindre'
import { ConseilsTache } from './pages/conseils-tache'
import { Taches } from './pages/taches'

// L'application est sous /app : la racine accueillera la landing page (en attendant, elle redirige vers /app).
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: 'app', component: Accueil, title: MARQUE.nom },
  { path: 'app/nouveau', component: CreerFoyer, title: 'Nouveau foyer' },
  { path: 'app/rejoindre', component: Rejoindre, title: 'Rejoindre le foyer' },
  { path: 'app/gerant', component: Gerant, title: 'Gérant' },
  { path: 'app/taches', component: Taches, title: 'Tâches du jour' },
  { path: 'app/taches/:id', component: ConseilsTache, title: 'Conseils' }, // ouverte par le QR code collé sur l'appareil
  // Chargé à la demande : Three.js n'alourdit pas le reste de l'app
  { path: 'app/objet', loadComponent: () => import('./pages/simulateur').then((m) => m.Simulateur), title: 'Objet' },
  // Démo : le téléphone (l'appli en iframe) et l'objet 3D sur la même page
  { path: 'demo', loadComponent: () => import('./pages/demo').then((m) => m.Demo), title: 'Démo' },
  { path: 'design', component: Design, title: 'Design' },
  { path: '**', redirectTo: 'app' },
]
