import { Component, input } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { HEX_PALETTE, PALETTE, couleurLibre } from '../couleurs'
import { JOURS, depuisHex, versHex, type Difficulte, type ReglagesTache, type Tache, type TachePredefinie } from '../api'
import { DIFFICULTES, pointsPonderes, texteCoef } from '../difficultes'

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
    <div class="label">Couleur
      @if (!hexPalette.includes(form().couleur) || prises().includes(form().couleur)) { <span class="erreur"> · à choisir</span> }
    </div>
    <div class="palette" role="radiogroup" aria-label="Couleur">
      @for (c of palette; track c.nom) {
        <button
          type="button"
          role="radio"
          class="teinte"
          [class.choisie]="hex(c.couleur) === form().couleur"
          [attr.aria-checked]="hex(c.couleur) === form().couleur"
          [disabled]="prises().includes(hex(c.couleur))"
          [style.background]="hex(c.couleur)"
          [title]="prises().includes(hex(c.couleur)) ? c.nom + ' (déjà utilisée)' : c.nom"
          [attr.aria-label]="c.nom"
          (click)="form().couleur = hex(c.couleur)"
        ></button>
      }
    </div>
    <div class="ligne">
      <label class="large">
        Répétition
        <select [(ngModel)]="form().type">
          <option value="aucune">Une fois</option>
          <option value="intervalle">Tous les N jours</option>
          <option value="semaine">Certains jours</option>
        </select>
      </label>
    </div>

    @if (form().type === 'intervalle') {
      <div class="ligne">
        Tous les
        <input type="number" min="1" max="365" class="nombre" [(ngModel)]="form().nbJours" />
        jour(s)
      </div>
    }
    @if (form().type === 'semaine') {
      <div class="ligne jours">
        @for (j of jours; track $index) {
          <button type="button" class="petit" [class.secondaire]="!form().jours.includes($index + 1)" (click)="basculer($index + 1)">
            {{ j.slice(0, 3) }}
          </button>
        }
      </div>
    }

    <div class="label">Difficulté</div>
    <div class="choix-segment" role="radiogroup" aria-label="Difficulté">
      @for (d of difficultes; track d.id) {
        <button
          type="button"
          role="radio"
          class="petit"
          [class.secondaire]="form().difficulte !== d.id"
          [attr.aria-checked]="form().difficulte === d.id"
          (click)="form().difficulte = d.id"
        >
          {{ d.libelle }} {{ texteCoef(d.id) }}
        </button>
      }
    </div>

    <div class="ligne">
      <label class="large">
        Temps gagné (min, facultatif)
        <input type="number" min="1" max="600" [(ngModel)]="form().minutes" placeholder="—" />
      </label>
      <label class="large">
        Points de base
        <input type="number" min="0" max="1000" [(ngModel)]="form().points" />
      </label>
    </div>
    @if (texteCoef(form().difficulte)) {
      <p class="discret">
        {{ form().points || 0 }} pts {{ texteCoef(form().difficulte) }} =
        <strong>{{ pointsPonderes(+form().points || 0, form().difficulte) }} pts</strong> gagnés
      </p>
    }

    <label>
      Conseils (facultatif, un par ligne)
      <textarea [(ngModel)]="form().conseils" rows="4" placeholder="Blanc : 40 °C, 60 °C pour les draps"></textarea>
    </label>
    <p class="discret">Visibles par tout le foyer sur la page de la tâche, avec un QR code à coller sur l'appareil.</p>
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
  readonly texteCoef = texteCoef
  readonly pointsPonderes = pointsPonderes

  basculer(j: number) {
    const f = this.form()
    f.jours = f.jours.includes(j) ? f.jours.filter((x) => x !== j) : [...f.jours, j]
  }
}
