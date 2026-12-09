import { Component, input, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { api, type ContenuFiche, type Fiche, type TachePredefinie } from '../api'

/** État du formulaire d'une fiche : un conseil par ligne dans la zone de texte. predefinieId '' = aucune tâche liée. */
export type FormFiche = { titre: string; predefinieId: string; conseils: string }

export const formVide = (): FormFiche => ({ titre: '', predefinieId: '', conseils: '' })
export const formDepuisFiche = (f: Fiche): FormFiche => ({
  titre: f.titre,
  predefinieId: f.predefinieId ?? '',
  conseils: f.conseils.join('\n'),
})
export const versContenu = (f: FormFiche): ContenuFiche => ({
  titre: f.titre.trim(),
  predefinieId: f.predefinieId || null,
  conseils: f.conseils.split('\n').map((c) => c.trim()).filter((c) => c !== ''),
})
export const ficheValide = (f: FormFiche) => versContenu(f).titre !== '' && versContenu(f).conseils.length > 0

/** Champs d'une fiche d'info (gérant) : titre, tâche liée (facultatif), conseils un par ligne. */
@Component({
  selector: 'ui-edition-fiche',
  imports: [FormsModule],
  template: `
    <label>
      Titre
      <input [(ngModel)]="form().titre" maxlength="60" placeholder="Machine à laver" />
    </label>
    <label>
      Liée à la tâche (lien « Conseils » sur cette tâche)
      <select [(ngModel)]="form().predefinieId">
        <option value="">Aucune</option>
        @for (p of predefinies(); track p.id) {
          <option [value]="p.id">{{ p.nom }}</option>
        }
      </select>
    </label>
    <label>
      Conseils (un par ligne)
      <textarea [(ngModel)]="form().conseils" rows="6" placeholder="Blanc : 40 °C, 60 °C pour les draps"></textarea>
    </label>
  `,
})
export class EditionFiche {
  form = input.required<FormFiche>()
  predefinies = signal<TachePredefinie[]>([])

  constructor() {
    api.tachesPredefinies().then((p) => this.predefinies.set(p)).catch(() => {})
  }
}
