import { Component, computed, effect, inject, signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router'
import { filter, map } from 'rxjs'
import { api } from './api'
import { moiCourant } from './foyer-courant'
import { jeton } from './session'
import { Icone } from './ui/icone'

/**
 * Coquille de l'appli : la page courante et, une fois l'appareil relié à un foyer, la barre de navigation du bas
 * (maquette). Gérant : Accueil, Tâches du foyer, + (ajouter une tâche ou un membre), Stats, Réglages.
 * Membre : Accueil, Stats, Réglages.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icone],
  host: { '[class.avec-nav]': 'nav()' },
  template: `
    <main>
      <router-outlet />
    </main>

    @if (nav()) {
      @if (feuille()) {
        <div class="voile" (click)="feuille.set(false)"></div>
        <div class="feuille" role="dialog" aria-label="Ajouter">
          <div class="poignee"></div>
          <h2>ajouter</h2>
          <a class="choix" routerLink="/app/gerant/nouvelle" (click)="feuille.set(false)">
            <span class="rond"><ui-icone nom="liste" [taille]="18" /></span>
            <span class="tx"><b>Une tâche</b><small>Choisie dans la liste des tâches courantes</small></span>
            <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
          </a>
          <a class="choix" routerLink="/app/membres" [queryParams]="{ ajout: 1 }" (click)="feuille.set(false)">
            <span class="rond"><ui-icone nom="ajoutp" [taille]="18" /></span>
            <span class="tx"><b>Un membre</b><small>Prénom, puis QR code personnel</small></span>
            <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
          </a>
        </div>
      }
      <nav class="nav" aria-label="Navigation">
        <a routerLink="/app/taches" routerLinkActive="actif" ariaCurrentWhenActive="page" aria-label="Accueil" [routerLinkActiveOptions]="{ exact: true }">
          <ui-icone nom="maison" [taille]="22" />
        </a>
        @if (gerant()) {
          <a routerLink="/app/gerant" routerLinkActive="actif" ariaCurrentWhenActive="page" aria-label="Tâches du foyer">
            <ui-icone nom="taches" [taille]="22" />
          </a>
          <button class="plus" (click)="feuille.set(!feuille())" [attr.aria-label]="feuille() ? 'Fermer' : 'Ajouter une tâche ou un membre'" [attr.aria-expanded]="feuille()">
            <ui-icone [nom]="feuille() ? 'croix' : 'plus'" [taille]="22" [trait]="2.2" />
          </button>
        }
        <a routerLink="/app/stats" routerLinkActive="actif" ariaCurrentWhenActive="page" aria-label="Stats">
          <ui-icone nom="stats" [taille]="22" />
        </a>
        <a routerLink="/app/parametres" routerLinkActive="actif" ariaCurrentWhenActive="page" aria-label="Réglages">
          <ui-icone nom="reglages" [taille]="22" />
        </a>
      </nav>
    }
  `,
})
export class App {
  /** Appli affichée dans le téléphone de la page démo. */
  readonly dansLeTelephone = window.self !== window.top
  private router = inject(Router)
  private url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects.split(/[?#]/)[0]),
    ),
    { initialValue: '' },
  )
  feuille = signal(false)
  gerant = computed(() => moiCourant()?.role === 'gerant')

  /** Barre du bas : appareil relié, membre connu, dans l'appli (pas à l'accueil, ni pendant la création ou l'arrivée). */
  nav = computed(() => {
    const u = this.url()
    const horsNav = ['/app', '/app/nouveau', '/app/rejoindre']
    return !!jeton() && !!moiCourant() && u.startsWith('/app') && !horsNav.includes(u)
  })

  constructor() {
    if (this.dansLeTelephone) document.documentElement.classList.add('dans-telephone') // styles.css : sans barre de défilement
    // Membre inconnu (page sans suivi du foyer, comme l'objet) : on le demande une fois. Délié : on l'oublie.
    effect(() => {
      const j = jeton()
      if (!j) moiCourant.set(null)
      else if (!moiCourant()) api.moi().then((r) => moiCourant.set(r.membre)).catch(() => {})
    })
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.feuille.set(false))
  }
}
