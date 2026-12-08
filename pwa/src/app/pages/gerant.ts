import { Component, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterLink } from '@angular/router'
import {
  JOURS,
  api,
  depuisHex,
  heure,
  jourProchain,
  libelleRecurrence,
  messageErreur,
  nomMembre,
  rgb,
  versHex,
  type Foyer,
  type Recurrence,
  type Tache,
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
                  {{ libelleRecurrence(t.recurrence) }}
                  @if (t.id === f.tacheCouranteId) { · <b>affichée sur l'objet</b> }
                </small>
                @if (t.statut === 'faite') {
                  <small class="ok">✓ Faite par {{ nomMembre(f, t.faitePar) }} à {{ heure(t.faiteA) }}</small>
                  @if (t.prochaineLe) {
                    <small>Revient {{ jourProchain(t.prochaineLe) }}</small>
                  }
                }
              </div>
              <div class="actions">
                @if (t.statut === 'faite') {
                  <button class="secondaire petit" (click)="remettre(t.id)">Remettre à faire</button>
                }
                <button class="lien petit" (click)="supprimer(t)" aria-label="Retirer la tâche">Retirer</button>
              </div>
            </li>
          } @empty {
            <li class="discret">Aucune tâche : ajoute-en une ci-dessous.</li>
          }
        </ul>

        <h2>Ajouter une tâche</h2>
        @if (disponibles().length === 0) {
          <p class="discret">Toutes les tâches prédéfinies sont déjà dans le foyer.</p>
        } @else {
          <div class="ligne">
            <label class="large">
              Tâche
              <select [ngModel]="choix()" (ngModelChange)="choisirTache($event)">
                <option value="">Choisir…</option>
                @for (p of disponibles(); track p.id) {
                  <option [value]="p.id">{{ p.nom }}</option>
                }
              </select>
            </label>
            <label>
              Couleur
              <input type="color" [(ngModel)]="couleur" />
            </label>
          </div>

          <label>
            Répétition
            <select [(ngModel)]="typeRecurrence">
              <option value="aucune">Une fois</option>
              <option value="intervalle">Tous les N jours</option>
              <option value="semaine">Certains jours de la semaine</option>
            </select>
          </label>

          @if (typeRecurrence === 'intervalle') {
            <div class="ligne">
              Tous les
              <input type="number" min="1" max="365" class="nombre" [(ngModel)]="nbJours" />
              jour(s)
            </div>
          }
          @if (typeRecurrence === 'semaine') {
            <div class="ligne jours">
              @for (j of jours; track $index) {
                <button
                  class="petit"
                  [class.secondaire]="!joursChoisis.has($index + 1)"
                  (click)="basculerJour($index + 1)"
                >
                  {{ j.slice(0, 3) }}
                </button>
              }
            </div>
          }

          <button (click)="ajouter()" [disabled]="!choix() || !recurrenceValide()">Ajouter</button>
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
  readonly libelleRecurrence = libelleRecurrence
  readonly jourProchain = jourProchain
  readonly jours = JOURS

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
  typeRecurrence: Recurrence['type'] = 'aucune'
  nbJours = 1
  joursChoisis = new Set<number>()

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

  basculerJour(j: number) {
    if (this.joursChoisis.has(j)) this.joursChoisis.delete(j)
    else this.joursChoisis.add(j)
  }

  recurrence(): Recurrence {
    if (this.typeRecurrence === 'intervalle') return { type: 'intervalle', nbJours: Number(this.nbJours) }
    if (this.typeRecurrence === 'semaine') return { type: 'semaine', jours: [...this.joursChoisis].sort() }
    return { type: 'aucune' }
  }

  recurrenceValide(): boolean {
    if (this.typeRecurrence === 'intervalle') return Number.isInteger(Number(this.nbJours)) && this.nbJours >= 1
    if (this.typeRecurrence === 'semaine') return this.joursChoisis.size > 0
    return true
  }

  async ajouter() {
    const ok = await this.action(() => api.ajouterTache(this.choix(), depuisHex(this.couleur), this.recurrence()))
    if (ok) {
      this.choix.set('')
      this.typeRecurrence = 'aucune'
      this.nbJours = 1
      this.joursChoisis.clear()
    }
  }

  remettre(tacheId: number) {
    this.action(() => api.remettre(tacheId, membreId()!))
  }

  supprimer(t: Tache) {
    if (confirm(`Retirer « ${t.nom} » du foyer ?`)) this.action(() => api.supprimer(t.id, membreId()!))
  }

  reset() {
    if (confirm('Remettre le foyer de démo ? Les modifications seront perdues.')) this.action(() => api.reset())
  }

  private async action(fn: () => Promise<unknown>): Promise<boolean> {
    try {
      await fn()
      await this.charger()
      return true
    } catch (e) {
      this.erreur.set(messageErreur(e))
      return false
    }
  }
}
