import { Component, computed } from '@angular/core'
import { duree } from '../api'
import { DIFFICULTES } from '../difficultes'
import { suivreFoyer } from '../foyer-courant'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'
import { Repartition } from '../ui/repartition'

/** Qui porte quoi (maquette « qui porte quoi ») : points du foyer, part de chacun, temps gagné. Pas de classement. */
@Component({
  selector: 'app-stats',
  imports: [Entete, Icone, Repartition],
  template: `
    @if (foyer(); as f) {
      <ui-entete titre="qui porte quoi" [sous]="f.nom + ' · depuis le début'" />

      <div class="carte-d horizontale">
        <span class="rond"><ui-icone nom="check" [taille]="20" [trait]="2.2" /></span>
        <div><span class="chiffre">{{ totalPoints() }} points</span><p>de tâches faites par le foyer</p></div>
      </div>

      <div class="label" role="heading" aria-level="2"><span>Part de la charge</span></div>
      <ui-repartition [membres]="f.membres" [moiId]="moi()?.id ?? null" />

      @if (tempsGagne() > 0) {
        <div class="label" role="heading" aria-level="2"><span>Temps gagné</span></div>
        <div class="carte-d horizontale">
          <span class="rond"><ui-icone nom="horloge" [taille]="20" /></span>
          <div>
            <span class="chiffre">{{ duree(tempsGagne()) }}</span>
            <p>{{ moi()?.role === 'gerant' ? 'gagnées par toi : ce sont les tâches faites par les autres' : 'données au foyer par toi' }}</p>
          </div>
        </div>
      }

      <div class="label" role="heading" aria-level="2"><span>Comment sont comptés les points</span></div>
      <div class="ligne">
        @for (d of difficultes; track d.id) {
          <span class="etiquette">{{ d.libelle }} ×{{ coef(d.coef) }}</span>
        }
      </div>
      <p class="note">Points de base × pénibilité, choisie par le gérant pour chaque tâche.</p>
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
    }
  `,
})
export class Stats {
  readonly duree = duree
  readonly difficultes = DIFFICULTES
  coef = (c: number) => String(c).replace('.', ',')

  private suivi = suivreFoyer(5000)
  foyer = this.suivi.foyer
  moi = this.suivi.moi
  erreur = this.suivi.erreur
  totalPoints = computed(() => this.foyer()?.membres.reduce((s, m) => s + m.points, 0) ?? 0)
  /** Gérant : temps des tâches faites par les autres. Membre : le temps qu'il a donné au foyer. */
  tempsGagne = computed(() => {
    const moi = this.moi()
    const membres = this.foyer()?.membres ?? []
    if (!moi) return 0
    return moi.role === 'gerant' ? membres.filter((m) => m.id !== moi.id).reduce((s, m) => s + m.minutes, 0) : moi.minutes
  })
}
