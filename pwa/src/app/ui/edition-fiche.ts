import { Component, input } from '@angular/core'
import { FormsModule } from '@angular/forms'
import type { ContenuFiche, Fiche } from '../api'

/** État du formulaire d'une fiche : un conseil par ligne dans la zone de texte. */
export type FormFiche = { titre: string; conseils: string }

export const formVide = (): FormFiche => ({ titre: '', conseils: '' })
export const formDepuisFiche = (f: Fiche): FormFiche => ({ titre: f.titre, conseils: f.conseils.join('\n') })
export const versContenu = (f: FormFiche): ContenuFiche => ({
  titre: f.titre.trim(),
  conseils: f.conseils.split('\n').map((c) => c.trim()).filter((c) => c !== ''),
})
export const ficheValide = (f: FormFiche) => versContenu(f).titre !== '' && versContenu(f).conseils.length > 0

/** Champs d'une fiche d'info (gérant) : titre + conseils, un par ligne. */
@Component({
  selector: 'ui-edition-fiche',
  imports: [FormsModule],
  template: `
    <label>
      Titre
      <input [(ngModel)]="form().titre" maxlength="60" placeholder="Machine à laver" />
    </label>
    <label>
      Conseils (un par ligne)
      <textarea [(ngModel)]="form().conseils" rows="6" placeholder="Blanc : 40 °C, 60 °C pour les draps"></textarea>
    </label>
  `,
})
export class EditionFiche {
  form = input.required<FormFiche>()
}
