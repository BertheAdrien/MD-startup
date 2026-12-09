import { Component, computed } from '@angular/core'
import { RouterLink } from '@angular/router'
import { api, duree, messageErreur } from '../api'
import { suivreFoyer } from '../foyer-courant'
import { Deconnexion } from '../ui/deconnexion'
import { LigneTache } from '../ui/ligne-tache'
import { Repartition } from '../ui/repartition'

/** Page de chaque membre (gérant compris) : ses points, les tâches du foyer, leur couleur et leur statut. */
@Component({
  selector: 'app-taches',
  imports: [RouterLink, LigneTache, Repartition, Deconnexion],
  template: `
    @if (foyer(); as f) {
      @if (moi(); as m) {
        <h1>Bonjour {{ m.nom }}</h1>
        <div class="score carte">
          <div><strong>{{ m.points }}</strong><small>points</small></div>
          <div><strong>{{ m.nbTaches }}</strong><small>tâche(s) faite(s)</small></div>
          @if (m.minutes > 0) {
            <div><strong>{{ duree(m.minutes) }}</strong><small>pour le foyer</small></div>
          }
        </div>
      }

      <h2>Tâches du jour</h2>
      <p class="discret">{{ restantes() === 0 ? 'Tout est fait, bravo !' : restantes() + ' à faire' }}</p>

      <ul class="taches">
        @for (t of f.taches; track t.id) {
          <li ui-ligne-tache [tache]="t" [foyer]="f" [moiId]="moi()?.id ?? null">
            @if (t.statut === 'a_faire') {
              <div class="actions">
                <!-- Seul le gérant valide depuis son téléphone ; les autres passent leur carte sur l'objet -->
                @if (moi()?.role === 'gerant') {
                  <button class="secondaire petit" (click)="faite(t.id)">C'est fait !</button>
                }
                @if (t.pointsGagnes > 0) {
                  <small class="discret">+{{ t.pointsGagnes }} pts</small>
                }
              </div>
            }
          </li>
        } @empty {
          <li class="discret">Le gérant n'a pas encore ajouté de tâche.</li>
        }
      </ul>
      <p class="discret centre-texte">
        Sur l'objet, pose ta carte NFC pour valider la tâche affichée.
      </p>

      @if (f.membres.length > 1) {
        <h2>Qui porte quoi</h2>
        <p class="discret">Part des points gagnés par chacun (les tâches difficiles comptent plus).</p>
        <ui-repartition [membres]="f.membres" [moiId]="moi()?.id ?? null" />
      }

      <div class="pile espace">
        <a class="bouton secondaire" routerLink="/app/objet">Voir l'objet</a>
        @if (moi()?.role === 'gerant') {
          <a class="bouton secondaire" routerLink="/app/gerant">Espace gérant</a>
        }
      </div>

      <ui-deconnexion [gerant]="moi()?.role === 'gerant'" />
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class Taches {
  readonly duree = duree
  private suivi = suivreFoyer(3000)
  foyer = this.suivi.foyer
  moi = this.suivi.moi
  erreur = this.suivi.erreur
  restantes = computed(() => this.foyer()?.taches.filter((t) => t.statut === 'a_faire').length ?? 0)

  /** Le gérant valide une tâche qu'il a faite, depuis son téléphone (sans passer par l'objet). */
  async faite(tacheId: number) {
    try {
      await api.valider(tacheId)
      await this.suivi.charger()
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }
}
