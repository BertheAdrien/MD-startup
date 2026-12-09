import { Routes } from '@angular/router'
import { MARQUE } from './marque'
import { Accueil } from './pages/accueil'
import { CreerFoyer } from './pages/creer-foyer'
import { Design } from './pages/design'
import { Fiche } from './pages/fiche'
import { Fiches } from './pages/fiches'
import { Gerant } from './pages/gerant'
import { Rejoindre } from './pages/rejoindre'
import { Taches } from './pages/taches'

// L'application est sous /app : la racine accueillera la landing page (en attendant, elle redirige vers /app).
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: 'app', component: Accueil, title: MARQUE.nom },
  { path: 'app/nouveau', component: CreerFoyer, title: 'Nouveau foyer' },
  { path: 'app/rejoindre', component: Rejoindre, title: 'Rejoindre le foyer' },
  { path: 'app/gerant', component: Gerant, title: 'Gérant' },
  { path: 'app/taches', component: Taches, title: 'Tâches du jour' },
  { path: 'app/fiches', component: Fiches, title: 'Conseils du foyer' },
  { path: 'app/fiches/:id', component: Fiche, title: 'Conseils' }, // ouverte par le QR code collé sur l'appareil
  // Chargé à la demande : Three.js n'alourdit pas le reste de l'app
  { path: 'app/objet', loadComponent: () => import('./pages/simulateur').then((m) => m.Simulateur), title: 'Objet' },
  { path: 'design', component: Design, title: 'Design' },
  { path: '**', redirectTo: 'app' },
]
