import { Component, input } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { JOURS, depuisHex, versHex, type ReglagesTache, type Tache, type TachePredefinie } from '../api'

/** État du formulaire d'une tâche (modifié directement par les champs). */
export type FormTache = {
  couleur: string // #rrggbb
  type: 'aucune' | 'intervalle' | 'semaine'
  nbJours: number
  jours: number[] // 1 = lundi … 7 = dimanche
  minutes: number | null
  points: number
}

export function formDepuisPredefinie(p: TachePredefinie): FormTache {
  return { couleur: versHex(p.couleurSuggeree), type: 'aucune', nbJours: 1, jours: [], minutes: p.minutesSuggerees, points: p.pointsSuggeres }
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
  }
}

export function formValide(f: FormTache): boolean {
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
  }
}

/** Champs de réglage d'une tâche : couleur, répétition, temps gagné (facultatif), points. */
@Component({
  selector: 'ui-reglages-tache',
  imports: [FormsModule],
  template: `
    <div class="ligne">
      <label>
        Couleur
        <input type="color" [(ngModel)]="form().couleur" />
      </label>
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

    <div class="ligne">
      <label class="large">
        Temps gagné (min, facultatif)
        <input type="number" min="1" max="600" [(ngModel)]="form().minutes" placeholder="—" />
      </label>
      <label class="large">
        Points gagnés
        <input type="number" min="0" max="1000" [(ngModel)]="form().points" />
      </label>
    </div>
  `,
})
export class ReglagesTacheForm {
  form = input.required<FormTache>()
  readonly jours = JOURS

  basculer(j: number) {
    const f = this.form()
    f.jours = f.jours.includes(j) ? f.jours.filter((x) => x !== j) : [...f.jours, j]
  }
}
