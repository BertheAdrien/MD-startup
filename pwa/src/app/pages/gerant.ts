import { Component, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterLink } from '@angular/router'
import {
  LIBELLES_RECURRENCE,
  api,
  depuisHex,
  heure,
  messageErreur,
  nomMembre,
  rgb,
  versHex,
  type Foyer,
  type Recurrence,
  type TachePredefinie,
} from '../api'
import { rafraichir } from '../polling'
import { membreId } from '../session'

@Component({
  selector: 'app-gerant',
  imports: [FormsModule, RouterLink],
  template: `
    @if (foyer(); as f) {
      @if (moi()?.role !== 'gerant') {
        <p>Cet écran est réservé au gérant du foyer.</p>
        <a class="bouton" routerLink="/">Choisir mon profil</a>
      } @else {
        <h1>{{ f.nom }}</h1>
        <p class="discret">Bonjour {{ moi()!.nom }} · gérant</p>

        <h2>Tâches ({{ restantes() }} à faire)</h2>
        <ul class="taches">
          @for (t of f.taches; track t.id) {
            <li [class.faite]="t.statut === 'faite'">
              <span class="pastille" [style.background]="rgb(t.couleur)"></span>
              <div class="infos">
                <strong>{{ t.nom }}</strong>
                <small>
                  {{ libelles[t.recurrence] }}
                  @if (t.id === f.tacheCouranteId) { · <b>affichée sur l'objet</b> }
                </small>
                @if (t.statut === 'faite') {
                  <small class="ok">✓ Faite par {{ nomMembre(f, t.faitePar) }} à {{ heure(t.faiteA) }}</small>
                }
              </div>
              @if (t.statut === 'faite') {
                <button class="secondaire petit" (click)="remettre(t.id)">Remettre à faire</button>
              }
            </li>
          } @empty {
            <li class="discret">Aucune tâche : ajoute-en une ci-dessous.</li>
          }
        </ul>

        <h2>Ajouter une tâche</h2>
        @if (disponibles().length === 0) {
          <p class="discret">Toutes les tâches prédéfinies sont déjà dans le foyer.</p>
        } @else {
          <label>
            Tâche
            <select [ngModel]="choix()" (ngModelChange)="choisirTache($event)">
              <option value="">Choisir…</option>
              @for (p of disponibles(); track p.id) {
                <option [value]="p.id">{{ p.nom }}</option>
              }
            </select>
          </label>
          <div class="ligne">
            <label>
              Couleur
              <input type="color" [(ngModel)]="couleur" />
            </label>
            <label class="large">
              Répétition
              <select [(ngModel)]="recurrence">
                @for (r of recurrences; track r) {
                  <option [value]="r">{{ libelles[r] }}</option>
                }
              </select>
            </label>
          </div>
          <button (click)="ajouter()" [disabled]="!choix()">Ajouter</button>
        }

        <h2>Membres</h2>
        <ul class="simple">
          @for (m of f.membres; track m.id) {
            <li>{{ m.nom }} <span class="etiquette">{{ m.role === 'gerant' ? 'Gérant' : 'Acteur' }}</span></li>
          }
        </ul>

        <div class="pile espace">
          <a class="bouton secondaire" routerLink="/objet">Simulateur de l'objet</a>
          <button class="lien" (click)="reset()">Remettre les données de démo</button>
        </div>
      }
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class Gerant {
  readonly rgb = rgb
  readonly heure = heure
  readonly nomMembre = nomMembre
  readonly libelles = LIBELLES_RECURRENCE
  readonly recurrences: Recurrence[] = ['aucune', 'quotidienne', 'hebdomadaire']

  foyer = signal<Foyer | null>(null)
  predefinies = signal<TachePredefinie[]>([])
  erreur = signal('')

  moi = computed(() => this.foyer()?.membres.find((m) => m.id === membreId()))
  restantes = computed(() => this.foyer()?.taches.filter((t) => t.statut === 'a_faire').length ?? 0)
  disponibles = computed(() => {
    const deja = new Set(this.foyer()?.taches.map((t) => t.predefinieId))
    return this.predefinies().filter((p) => !deja.has(p.id))
  })

  // Formulaire d'ajout
  choix = signal('')
  couleur = '#ff0000'
  recurrence: Recurrence = 'aucune'

  constructor() {
    api.tachesPredefinies().then((p) => this.predefinies.set(p)).catch(() => {})
    // Rafraîchi régulièrement : le gérant voit les validations NFC arriver.
    rafraichir(() => this.charger(), 3000)
  }

  async charger() {
    try {
      this.foyer.set(await api.foyer())
      this.erreur.set('')
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }

  choisirTache(id: string) {
    this.choix.set(id)
    const p = this.predefinies().find((x) => x.id === id)
    if (p) this.couleur = versHex(p.couleurSuggeree)
  }

  async ajouter() {
    await this.action(() => api.ajouterTache(this.choix(), depuisHex(this.couleur), this.recurrence))
    this.choix.set('')
    this.recurrence = 'aucune'
  }

  remettre(tacheId: number) {
    this.action(() => api.remettre(tacheId, membreId()!))
  }

  reset() {
    if (confirm('Remettre le foyer de démo ? Les modifications seront perdues.')) this.action(() => api.reset())
  }

  private async action(fn: () => Promise<unknown>) {
    try {
      await fn()
      await this.charger()
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }
}
