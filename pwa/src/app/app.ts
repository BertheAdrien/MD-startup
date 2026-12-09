import { Component } from '@angular/core'
import { RouterLink, RouterOutlet } from '@angular/router'
import { BoutonTheme } from './ui/bouton-theme'
import { Logo } from './ui/logo'

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, Logo, BoutonTheme],
  template: `
    <header class="barre">
      <a routerLink="/app"><ui-logo /></a>
      <nav class="ligne-nav">
        <a routerLink="/app/taches">Ma page</a>
        <a routerLink="/app/objet">Objet</a>
        @if (!dansLeTelephone) {
          <a routerLink="/demo">Démo</a>
        }
        <ui-bouton-theme />
      </nav>
    </header>
    <main>
      <router-outlet />
    </main>
  `,
})
export class App {
  /** Appli affichée dans le téléphone de la page démo : pas de lien vers la démo (sinon démo dans la démo). */
  readonly dansLeTelephone = window.self !== window.top

  constructor() {
    if (this.dansLeTelephone) document.documentElement.classList.add('dans-telephone') // styles.css : sans barre de défilement
  }
}
