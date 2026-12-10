import { Component } from '@angular/core'
import { RouterLink, RouterOutlet } from '@angular/router'
import { Logo } from './ui/logo'

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, Logo],
  template: `
    <header class="barre">
      <a routerLink="/app"><ui-logo /></a>
      <nav class="ligne-nav">
        <a routerLink="/app/taches">Ma page</a>
        <a routerLink="/app/objet">Objet</a>
        @if (!dansLeTelephone) {
          <a routerLink="/demo" class="lien-demo">Démo</a>
        }
        <a routerLink="/app/parametres" class="lien-parametres" aria-label="Paramètres" title="Paramètres">⚙</a>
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
