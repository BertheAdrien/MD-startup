import { Component, inject, signal } from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { ErreurApi, api, messageErreur, type Foyer, type Membre } from '../api'
import { choisirMembre } from '../session'

@Component({
  selector: 'app-accueil',
  imports: [RouterLink],
  template: `
    @if (foyer(); as f) {
      <h1>{{ f.nom }}</h1>
      <p class="discret">Qui es-tu ?</p>
      <div class="pile">
        @for (m of f.membres; track m.id) {
          <button class="gros" (click)="choisir(m)">
            {{ m.nom }}
            <span class="etiquette">{{ m.role === 'gerant' ? 'Gérant' : 'Acteur' }}</span>
          </button>
        }
      </div>

      <div class="pile espace">
        <a class="bouton secondaire" routerLink="/objet">Simulateur de l'objet</a>
        <a class="bouton lien" routerLink="/foyer/nouveau">Créer un autre foyer</a>
      </div>
    } @else if (aucunFoyer()) {
      <h1>Bienvenue</h1>
      <p>Aucun foyer pour l'instant.</p>
      <a class="bouton" routerLink="/foyer/nouveau">Créer mon foyer</a>
    } @else if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
      <button (click)="charger()">Réessayer</button>
    } @else {
      <p class="discret">Chargement…</p>
    }
  `,
})
export class Accueil {
  private router = inject(Router)
  foyer = signal<Foyer | null>(null)
  aucunFoyer = signal(false)
  erreur = signal('')

  constructor() {
    this.charger()
  }

  async charger() {
    this.erreur.set('')
    try {
      this.foyer.set(await api.foyer())
    } catch (e) {
      if (e instanceof ErreurApi && e.status === 404) this.aucunFoyer.set(true)
      else this.erreur.set(messageErreur(e))
    }
  }

  choisir(m: Membre) {
    choisirMembre(m.id)
    this.router.navigate([m.role === 'gerant' ? '/gerant' : '/taches'])
  }
}
