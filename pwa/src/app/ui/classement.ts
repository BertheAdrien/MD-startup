import { Component, computed, input } from '@angular/core'
import { duree, type Membre } from '../api'

/** Classement des membres du foyer par points. */
@Component({
  selector: 'ui-classement',
  template: `
    <ol class="classement">
      @for (m of tries(); track m.id; let i = $index) {
        <li [class.moi]="m.id === moiId()">
          <span class="rang">{{ i < 3 && m.points > 0 ? medailles[i] : i + 1 }}</span>
          <span class="large">{{ m.id === moiId() ? m.nom + ' (toi)' : m.nom }}</span>
          <strong>{{ m.points }} pts</strong>
          @if (m.minutes > 0) {
            <small class="discret">{{ duree(m.minutes) }}</small>
          }
        </li>
      }
    </ol>
  `,
})
export class Classement {
  membres = input.required<Membre[]>()
  moiId = input<number | null>(null)
  readonly medailles = ['🥇', '🥈', '🥉']
  readonly duree = duree
  tries = computed(() => [...this.membres()].sort((a, b) => b.points - a.points || a.id - b.id))
}
