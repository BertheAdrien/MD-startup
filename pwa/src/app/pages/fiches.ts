import { Component, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { api, messageErreur, type Fiche } from '../api'
import { suivreFoyer } from '../foyer-courant'
import { EditionFiche, ficheValide, formVide, versContenu, type FormFiche } from '../ui/edition-fiche'

/** Fiches d'info du foyer (conseils pour la machine à laver, le tri…) : tout le monde les lit, le gérant les gère. */
@Component({
  selector: 'app-fiches',
  imports: [RouterLink, EditionFiche],
  template: `
    <h1>Conseils du foyer</h1>
    <p class="discret">Des conseils pratiques. Chaque fiche a son QR code à coller sur l'appareil concerné.</p>

    <ul class="taches">
      @for (f of fiches(); track f.id) {
        <li>
          <div class="infos">
            <strong>{{ f.titre }}</strong>
            <small>{{ f.conseils.length }} conseil(s)</small>
          </div>
          <a class="bouton secondaire petit" [routerLink]="['/app/fiches', f.id]">Voir</a>
        </li>
      } @empty {
        @if (charge()) {
          <li class="discret">Aucune fiche pour l'instant.</li>
        }
      }
    </ul>

    @if (moi()?.role === 'gerant') {
      @if (nouvelle(); as n) {
        <div class="carte espace-petit">
          <ui-edition-fiche [form]="n" />
          <div class="ligne">
            <button (click)="ajouter()" [disabled]="!ficheValide(n)">Ajouter</button>
            <button class="secondaire" (click)="nouvelle.set(null)">Annuler</button>
          </div>
        </div>
      } @else {
        <button class="secondaire" (click)="nouvelle.set(formVide())">Nouvelle fiche</button>
      }
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class Fiches {
  readonly ficheValide = ficheValide
  readonly formVide = formVide

  private suivi = suivreFoyer(10000) // le rôle (gérant ou non) suffit ici : rafraîchi moins souvent
  moi = this.suivi.moi
  erreur = this.suivi.erreur
  fiches = signal<Fiche[]>([])
  charge = signal(false)
  nouvelle = signal<FormFiche | null>(null)

  constructor() {
    this.charger()
  }

  async charger() {
    try {
      this.fiches.set(await api.fiches())
      this.charge.set(true)
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }

  async ajouter() {
    try {
      await api.ajouterFiche(versContenu(this.nouvelle()!))
      this.nouvelle.set(null)
      await this.charger()
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }
}
