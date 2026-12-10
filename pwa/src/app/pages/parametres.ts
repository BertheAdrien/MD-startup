import { Component, computed } from '@angular/core'
import { RouterLink } from '@angular/router'
import { MARQUE } from '../marque'
import { jeton } from '../session'
import { choisirTheme, theme, type Theme } from '../theme'
import { Deconnexion } from '../ui/deconnexion'
import { suivreFoyer } from '../foyer-courant'

/**
 * Paramètres : apparence, cet appareil, informations légales.
 * Structure prévue pour accueillir les autres options quand la direction artistique sera prête.
 */
@Component({
  selector: 'app-parametres',
  imports: [RouterLink, Deconnexion],
  template: `
    <h1>Paramètres</h1>

    <section class="carte espace-petit">
      <h2>Apparence</h2>
      <div class="choix-segment" role="radiogroup" aria-label="Thème">
        @for (t of themes; track t.id) {
          <button
            type="button"
            role="radio"
            class="petit"
            [class.secondaire]="theme() !== t.id"
            [attr.aria-checked]="theme() === t.id"
            (click)="choisirTheme(t.id)"
          >
            {{ t.libelle }}
          </button>
        }
      </div>
      <p class="discret">« Automatique » suit le réglage du téléphone.</p>
    </section>

    @if (relie()) {
      <section class="carte espace-petit">
        <h2>Cet appareil</h2>
        @if (moi(); as m) {
          <p>
            Relié au foyer <strong>{{ foyer()?.nom }}</strong> : {{ m.nom }},
            {{ m.role === 'gerant' ? 'gérant' : 'membre' }}.
          </p>
        }
        <ui-deconnexion [gerant]="moi()?.role === 'gerant'" />
      </section>
    }

    <section class="carte espace-petit">
      <h2>Informations</h2>
      <ul class="liste-liens">
        <li><a routerLink="/app/mentions-legales">Mentions légales et données personnelles</a></li>
        <li><a routerLink="/app/accessibilite">Accessibilité</a></li>
      </ul>
      <p class="discret">{{ marque.nom }} · prototype de démonstration</p>
    </section>
  `,
})
export class Parametres {
  readonly marque = MARQUE
  readonly theme = theme
  readonly choisirTheme = choisirTheme
  readonly themes: { id: Theme; libelle: string }[] = [
    { id: 'auto', libelle: 'Automatique' },
    { id: 'clair', libelle: 'Clair' },
    { id: 'sombre', libelle: 'Sombre' },
  ]
  readonly relie = computed(() => !!jeton())
  private suivi = jeton() ? suivreFoyer(30000) : null
  moi = computed(() => this.suivi?.moi() ?? null)
  foyer = computed(() => this.suivi?.foyer() ?? null)
}
