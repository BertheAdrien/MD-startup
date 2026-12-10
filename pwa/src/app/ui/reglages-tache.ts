import { Component, input } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { HEX_PALETTE, PALETTE, couleurLibre } from '../couleurs'
import { JOURS, depuisHex, versHex, type Difficulte, type ReglagesTache, type Tache, type TachePredefinie } from '../api'
import { DIFFICULTES, pointsPonderes } from '../difficultes'

/** État du formulaire d'une tâche (modifié directement par les champs). */
export type FormTache = {
  couleur: string // #rrggbb
  type: 'aucune' | 'intervalle' | 'semaine'
  nbJours: number
  jours: number[] // 1 = lundi … 7 = dimanche
  minutes: number | null
  points: number
  difficulte: Difficulte
  conseils: string // un conseil par ligne
}

/** `prises` = couleurs (#rrggbb) déjà utilisées par d'autres tâches du foyer. */
export function formDepuisPredefinie(p: TachePredefinie, prises: string[]): FormTache {
  return { couleur: couleurLibre(versHex(p.couleurSuggeree), prises), type: 'aucune', nbJours: 1, jours: [], minutes: p.minutesSuggerees, points: p.pointsSuggeres, difficulte: p.difficulteSuggeree, conseils: p.conseilsSuggeres.join('\n') }
}

export function formDepuisTache(t: Tache): FormTache {
  const r = t.recurrence
  return {
    couleur: versHex(t.couleur),
    type: r.type,
    nbJours: r.type === 'intervalle' ? r.nbJours : 1,
    jours: r.type === 'semaine' ? [...r.jours] : [],
    minutes: t.minutes,
    points: t.points,
    difficulte: t.difficulte,
    conseils: t.conseils.join('\n'),
  }
}

export function formValide(f: FormTache, prises: string[] = []): boolean {
  if (!HEX_PALETTE.includes(f.couleur) || prises.includes(f.couleur)) return false
  if (f.type === 'intervalle' && !(Number.isInteger(Number(f.nbJours)) && f.nbJours >= 1)) return false
  if (f.type === 'semaine' && f.jours.length === 0) return false
  if (f.minutes != null && !(Number(f.minutes) >= 1)) return false // champ vidé = null
  return Number.isInteger(Number(f.points)) && Number(f.points) >= 0
}

export function versReglages(f: FormTache): ReglagesTache {
  const minutes = f.minutes == null ? null : Math.round(Number(f.minutes))
  return {
    couleur: depuisHex(f.couleur),
    recurrence:
      f.type === 'intervalle'
        ? { type: 'intervalle', nbJours: Number(f.nbJours) }
        : f.type === 'semaine'
          ? { type: 'semaine', jours: [...f.jours].sort() }
          : { type: 'aucune' },
    minutes,
    points: Math.round(Number(f.points)),
    difficulte: f.difficulte,
    conseils: f.conseils.split('\n').map((c) => c.trim()).filter((c) => c !== ''),
  }
}

/** Champs de réglage d'une tâche : couleur, répétition, difficulté, temps gagné (facultatif), points, conseils. */
@Component({
  selector: 'ui-reglages-tache',
  imports: [FormsModule],
  template: `
    <div class="label" role="heading" aria-level="2"><span>Fréquence</span></div>
    <div class="seg" role="radiogroup" aria-label="Fréquence">
      @for (t of types; track t.id) {
        <button type="button" role="radio" [attr.aria-checked]="form().type === t.id" (click)="form().type = t.id">{{ t.libelle }}</button>
      }
    </div>
    @if (form().type === 'intervalle') {
      <div class="rangee-h">
        <span>Tous les … jours</span>
        <input type="number" min="1" max="365" [(ngModel)]="form().nbJours" aria-label="Nombre de jours" />
      </div>
    }
    @if (form().type === 'semaine') {
      <div class="jours" role="group" aria-label="Jours de la semaine">
        @for (j of jours; track $index) {
          <button type="button" [attr.aria-pressed]="form().jours.includes($index + 1)" [attr.aria-label]="j" (click)="basculer($index + 1)">
            {{ j[0].toUpperCase() }}
          </button>
        }
      </div>
    }

    <div class="sep"></div>
    <div class="label" role="heading" aria-level="2">
      <span>Couleur sur l'objet</span>
      @if (!hexPalette.includes(form().couleur) || prises().includes(form().couleur)) {
        <span class="erreur">À choisir</span>
      } @else {
        <span>Choisie : {{ nomCouleur() }}</span>
      }
    </div>
    <div class="couleurs" role="radiogroup" aria-label="Couleur">
      @for (c of palette; track c.nom) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="hex(c.couleur) === form().couleur"
          [disabled]="prises().includes(hex(c.couleur))"
          [style.background]="hex(c.couleur)"
          [title]="prises().includes(hex(c.couleur)) ? c.nom + ' (déjà utilisée)' : c.nom"
          [attr.aria-label]="c.nom"
          (click)="form().couleur = hex(c.couleur)"
        ></button>
      }
    </div>
    <p class="note">Une couleur par tâche. Couleurs choisies pour rester distinguables avec un daltonisme.</p>

    <div class="sep"></div>
    <div class="label" role="heading" aria-level="2"><span>Pénibilité</span></div>
    <div class="seg" role="radiogroup" aria-label="Pénibilité">
      @for (d of difficultes; track d.id) {
        <button type="button" role="radio" [attr.aria-checked]="form().difficulte === d.id" (click)="form().difficulte = d.id">
          {{ d.libelle }} ×{{ coef(d.coef) }}
        </button>
      }
    </div>
    <div class="rangee-h">
      <span>Points de base</span>
      <input type="number" min="0" max="1000" [(ngModel)]="form().points" aria-label="Points de base" />
    </div>
    <div class="rangee-h">
      <span>Points gagnés</span>
      <span class="valeur accent">{{ pointsPonderes(+form().points || 0, form().difficulte) }} pts</span>
    </div>

    <div class="sep"></div>
    <div class="rangee-h">
      <span>Temps gagné <small class="discret">(min, facultatif)</small></span>
      <input type="number" min="1" max="600" [(ngModel)]="form().minutes" placeholder="—" aria-label="Temps gagné en minutes" />
    </div>

    <label>
      Conseils (facultatif, un par ligne)
      <textarea [(ngModel)]="form().conseils" rows="4" placeholder="Blanc : 40 °C, 60 °C pour les draps"></textarea>
    </label>
    <p class="note">Visibles par tout le foyer sur la page de la tâche, avec un QR code à coller sur l'appareil.</p>
  `,
})
export class ReglagesTacheForm {
  form = input.required<FormTache>()
  /** Couleurs déjà utilisées par d'autres tâches : grisées, non sélectionnables. */
  prises = input<string[]>([])
  readonly jours = JOURS
  readonly palette = PALETTE
  readonly hexPalette = HEX_PALETTE
  readonly hex = versHex
  readonly difficultes = DIFFICULTES
  readonly types: { id: FormTache['type']; libelle: string }[] = [
    { id: 'aucune', libelle: 'Une fois' },
    { id: 'intervalle', libelle: 'Tous les…' },
    { id: 'semaine', libelle: 'Certains jours' },
  ]
  coef = (c: number) => String(c).replace('.', ',')
  nomCouleur() {
    return this.palette.find((c) => this.hex(c.couleur) === this.form().couleur)?.nom.toLowerCase() ?? ''
  }
  readonly pointsPonderes = pointsPonderes

  basculer(j: number) {
    const f = this.form()
    f.jours = f.jours.includes(j) ? f.jours.filter((x) => x !== j) : [...f.jours, j]
  }
}
