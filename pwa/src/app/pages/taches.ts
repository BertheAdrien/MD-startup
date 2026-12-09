import { Component, computed } from '@angular/core'
import { RouterLink } from '@angular/router'
import { api, messageErreur } from '../api'
import { suivreFoyer } from '../foyer-courant'
import { Classement } from '../ui/classement'
import { Deconnexion } from '../ui/deconnexion'
import { LigneTache } from '../ui/ligne-tache'

/** Vue des membres : les tâches du foyer, leur couleur, leur statut, et le classement. */
@Component({
  selector: 'app-taches',
  imports: [RouterLink, LigneTache, Classement, Deconnexion],
  template: `
    @if (foyer(); as f) {
      <h1>Tâches du jour</h1>
      <p class="discret">
        @if (moi(); as m) { Bonjour {{ m.nom }} · {{ m.points }} pts · }
        {{ restantes() === 0 ? 'Tout est fait, bravo !' : restantes() + ' à faire' }}
      </p>

      <ul class="taches">
        @for (t of f.taches; track t.id) {
          <li ui-ligne-tache [tache]="t" [foyer]="f" [moiId]="moi()?.id ?? null">
            @if (t.statut === 'a_faire') {
              <div class="actions">
                <button class="secondaire petit" (click)="faite(t.id)">C'est fait !</button>
                @if (t.points > 0) {
                  <small class="discret">+{{ t.points }} pts</small>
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

      <div class="pile espace">
        <a class="bouton secondaire" routerLink="/app/objet">Voir l'objet</a>
        @if (moi()?.role === 'gerant') {
          <a class="bouton secondaire" routerLink="/app/gerant">Espace gérant</a>
        }
      </div>

      <h2>Classement</h2>
      <ui-classement [membres]="f.membres" [moiId]="moi()?.id ?? null" />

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
  private suivi = suivreFoyer(3000)
  foyer = this.suivi.foyer
  moi = this.suivi.moi
  erreur = this.suivi.erreur
  restantes = computed(() => this.foyer()?.taches.filter((t) => t.statut === 'a_faire').length ?? 0)

  /** Le membre valide lui-même une tâche depuis son téléphone (sans passer par l'objet). */
  async faite(tacheId: number) {
    try {
      await api.valider(tacheId)
      await this.suivi.charger()
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }
}
