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
        <a routerLink="/app/fiches">Conseils</a>
        <a routerLink="/app/objet">Objet</a>
        <ui-bouton-theme />
      </nav>
    </header>
    <main>
      <router-outlet />
    </main>
  `,
})
export class App {}
