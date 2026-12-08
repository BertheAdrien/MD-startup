import { Component, computed, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { api, heure, jourProchain, libelleRecurrence, messageErreur, nomMembre, rgb, type Foyer } from '../api'
import { rafraichir } from '../polling'
import { membreId } from '../session'

/** Vue des acteurs (et de tout le monde) : les tâches du jour, leur couleur et leur statut. */
@Component({
  selector: 'app-taches',
  imports: [RouterLink],
  template: `
    @if (foyer(); as f) {
      <h1>Tâches du jour</h1>
      <p class="discret">
        @if (moi(); as m) { Bonjour {{ m.nom }} · }
        {{ restantes() === 0 ? 'Tout est fait, bravo !' : restantes() + ' à faire' }}
      </p>

      <ul class="taches">
        @for (t of f.taches; track t.id) {
          <li [class.faite]="t.statut === 'faite'" [class.courante]="t.id === f.tacheCouranteId">
            <span class="pastille grosse" [style.background]="rgb(t.couleur)"></span>
            <div class="infos">
              <strong>{{ t.nom }}</strong>
              @if (t.statut === 'faite') {
                <small class="ok">
                  ✓ Faite par {{ t.faitePar === moi()?.id ? 'toi' : nomMembre(f, t.faitePar) }} à {{ heure(t.faiteA) }}
                </small>
                @if (t.prochaineLe) {
                  <small>Revient {{ jourProchain(t.prochaineLe) }}</small>
                }
              } @else {
                <small>
                  À faire · {{ libelleRecurrence(t.recurrence) }}
                  @if (t.id === f.tacheCouranteId) { · <b>sur l'objet</b> }
                </small>
              }
            </div>
          </li>
        } @empty {
          <li class="discret">Le gérant n'a pas encore ajouté de tâche.</li>
        }
      </ul>

      <div class="pile espace">
        <a class="bouton secondaire" routerLink="/objet">Simulateur de l'objet</a>
        <a class="bouton lien" routerLink="/">Changer de profil</a>
      </div>
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class Taches {
  readonly rgb = rgb
  readonly heure = heure
  readonly nomMembre = nomMembre
  readonly libelleRecurrence = libelleRecurrence
  readonly jourProchain = jourProchain

  foyer = signal<Foyer | null>(null)
  erreur = signal('')
  moi = computed(() => this.foyer()?.membres.find((m) => m.id === membreId()))
  restantes = computed(() => this.foyer()?.taches.filter((t) => t.statut === 'a_faire').length ?? 0)

  constructor() {
    rafraichir(async () => {
      try {
        this.foyer.set(await api.foyer())
        this.erreur.set('')
      } catch (e) {
        this.erreur.set(messageErreur(e))
      }
    }, 3000)
  }
}
