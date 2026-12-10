import { Component, afterNextRender, computed, effect, inject, Injector, signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router'
import { filter, map } from 'rxjs'
import { api } from './api'
import { moiCourant } from './foyer-courant'
import { jeton } from './session'
import { Icone } from './ui/icone'
import { Logo } from './ui/logo'
import { pageCourante } from './page-courante'

/**
 * Coquille de l'appli : la page courante et, une fois l'appareil relié à un foyer, la barre de navigation du bas
 * (maquette). Gérant : Accueil, Tâches du foyer, + (ajouter une tâche ou un membre), Stats, Réglages.
 * Membre : Accueil, Stats, Réglages.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icone, Logo],
  host: { '[class.avec-nav]': 'nav()', '[class.avec-entete]': 'entete()', '(document:keydown.escape)': 'fermer()' },
  template: `
    @if (entete()) {
      <header class="entete-app" [class.defile]="defile()" [inert]="feuille()">
        <div class="gauche">
          @if (page().retour; as r) {
            <a class="retour" [routerLink]="r" aria-label="Retour"><ui-icone nom="retour" [taille]="26" [trait]="1.6" /></a>
          }
          <a class="logo-entete" routerLink="/app/taches" aria-label="Accueil"><ui-logo [petit]="true" /></a>
        </div>
        <span class="titre-compact" aria-hidden="true">{{ page().titre }}</span>
        <div class="droite">
          @if (moi(); as m) {
            <a class="compte" routerLink="/app/parametres" [attr.aria-label]="'Connecté : ' + m.nom + ', ' + (m.role === 'gerant' ? 'gérant' : 'membre') + '. Réglages'">
              <span class="nom">{{ m.nom }}<small>{{ m.role === 'gerant' ? 'Gérant' : 'Membre' }}</small></span>
              <span class="avatar" [class.gerant]="m.role === 'gerant'">{{ m.nom[0] }}</span>
            </a>
          }
        </div>
      </header>
    }
    <main [inert]="feuille()">
      <router-outlet />
    </main>

    @if (nav()) {
      @if (feuille()) {
        <div class="voile" [class.fermeture]="fermeture()" (click)="fermer()"></div>
        <div
          class="feuille"
          [class.fermeture]="fermeture()"
          [class.tiree]="decalage() > 0"
          [style.--decalage.px]="decalage()"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titre-feuille"
          (pointerdown)="tirer($event)"
          (pointermove)="glisser($event)"
          (pointerup)="lacher()"
          (pointercancel)="lacher()"
        >
          <div class="poignee"></div>
          <h2 id="titre-feuille">Ajouter</h2>
          <a class="choix" routerLink="/app/gerant/nouvelle" (click)="fermer()">
            <span class="rond"><ui-icone nom="liste" [taille]="18" /></span>
            <span class="tx"><b>Une tâche</b><small>Choisie dans la liste des tâches courantes</small></span>
            <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
          </a>
          <a class="choix" routerLink="/app/membres" [queryParams]="{ ajout: 1 }" (click)="fermer()">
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
          <button class="plus" (click)="feuille() ? fermer() : ouvrir()" [attr.aria-label]="feuille() ? 'Fermer' : 'Ajouter une tâche ou un membre'" [attr.aria-expanded]="feuille()">
            <span class="icone-plus" [class.ouvert]="feuille() && !fermeture()"><ui-icone nom="plus" [taille]="22" [trait]="2.2" /></span>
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
  /** La feuille « ajouter » est en train de redescendre (animation de fermeture). */
  fermeture = signal(false)
  /** De combien la feuille est tirée vers le bas avec le doigt (px). */
  decalage = signal(0)
  private depart: number | null = null
  readonly page = pageCourante
  /** Compte connecté sur cet appareil (affiché dans l'en-tête). */
  moi = computed(() => (jeton() ? moiCourant() : null))
  /** La page a défilé : l'en-tête prend un fond et affiche le titre en petit. */
  defile = signal(false)
  /** En-tête fixe partout, sauf l'accueil (grand logo) et la page démo (grand écran). */
  entete = computed(() => {
    const u = this.url()
    return u !== '' && u !== '/app' && u !== '/demo'
  })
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
    // Changement de page : le lecteur d'écran (VoiceOver, TalkBack) est placé sur le titre de la nouvelle page,
    // sinon il reste sur le lien touché et rien n'annonce la page. Pas au premier chargement.
    let premiere = true
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.feuille.set(false)
      this.fermeture.set(false)
      if (premiere) {
        premiere = false
        return
      }
      afterNextRender(() => document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }), {
        injector: this.injector,
      })
    })
    addEventListener('scroll', () => this.defile.set(scrollY > 40), { passive: true })
  }

  private injector = inject(Injector)

  ouvrir() {
    this.decalage.set(0)
    this.fermeture.set(false)
    this.feuille.set(true)
    // Le focus entre dans la feuille (le reste de la page est inerte tant qu'elle est ouverte)
    afterNextRender(() => document.querySelector<HTMLElement>('.feuille .choix')?.focus(), { injector: this.injector })
  }

  /** Fait redescendre la feuille, puis la retire (durée : --duree-feuille de theme.css). */
  fermer() {
    if (!this.feuille() || this.fermeture()) return
    this.fermeture.set(true)
    const duree = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--duree-feuille')) * 1000 || 250
    setTimeout(() => {
      this.feuille.set(false)
      this.fermeture.set(false)
      this.decalage.set(0)
      // Retour du focus sur le bouton « + », sauf si on a choisi une entrée (on change alors de page)
      if (!document.activeElement || document.activeElement === document.body) {
        document.querySelector<HTMLElement>('.nav .plus')?.focus()
      }
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duree)
  }

  // Tirer la feuille vers le bas pour la fermer, comme sur un téléphone
  tirer(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('a')) return // un appui sur un choix reste un clic
    this.depart = e.clientY
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  glisser(e: PointerEvent) {
    if (this.depart !== null) this.decalage.set(Math.max(0, e.clientY - this.depart))
  }
  lacher() {
    if (this.depart === null) return
    this.depart = null
    if (this.decalage() > 80) this.fermer()
    else this.decalage.set(0)
  }
}
