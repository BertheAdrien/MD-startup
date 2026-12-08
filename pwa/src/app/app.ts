import { Component } from '@angular/core'
import { RouterLink, RouterOutlet } from '@angular/router'

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="barre">
      <a routerLink="/">🏠 Tâches maison</a>
      <a routerLink="/objet">Objet</a>
    </header>
    <main>
      <router-outlet />
    </main>
  `,
})
export class App {}
