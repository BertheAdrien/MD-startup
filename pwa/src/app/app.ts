import { Component } from '@angular/core'
import { RouterLink, RouterOutlet } from '@angular/router'
import { Logo } from './ui/logo'

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, Logo],
  template: `
    <header class="barre">
      <a routerLink="/app"><ui-logo /></a>
      <a routerLink="/app/objet">Objet</a>
    </header>
    <main>
      <router-outlet />
    </main>
  `,
})
export class App {}
