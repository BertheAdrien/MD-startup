import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core'
import type { Membre } from '../api'

/** Ce qu'on compte pour la répartition : points (pondérés par la difficulté), nombre de tâches ou temps. */
export type Mesure = 'points' | 'nbTaches' | 'minutes'

/** Couleurs des membres : variables --couleur-membre-1 … -8 de theme.css (le 9e membre reprend la 1re). */
const NB_COULEURS_MEMBRES = 8
export const couleurMembre = (i: number) => `var(--couleur-membre-${(i % NB_COULEURS_MEMBRES) + 1})`

export type Part = { membre: Membre; valeur: number; pourcent: number; couleur: string }

/**
 * Part de la charge portée par chaque membre, dans l'ordre du foyer (pas de classement : on montre un partage).
 * Les pourcentages arrondis font toujours 100 au total. Liste vide si personne n'a encore rien fait.
 */
export function parts(membres: Membre[], mesure: Mesure): Part[] {
  const total = membres.reduce((s, m) => s + m[mesure], 0)
  if (total === 0) return []
  const liste = membres.map((m, i) => ({ membre: m, valeur: m[mesure], exact: (m[mesure] / total) * 100, couleur: couleurMembre(i) }))
  // Arrondi qui tombe juste : les plus grands restes reçoivent les points manquants.
  const arrondis = liste.map((p) => Math.floor(p.exact))
  let manque = 100 - arrondis.reduce((s, n) => s + n, 0)
  for (const i of liste.map((p, i) => i).sort((a, b) => (liste[b].exact % 1) - (liste[a].exact % 1))) {
    if (manque-- <= 0) break
    arrondis[i]++
  }
  return liste.map(({ exact, ...p }, i) => ({ ...p, pourcent: arrondis[i] }))
}

/* Géométrie du camembert 3D (unités du viewBox SVG, pas des pixels d'écran) */
const R = 100 // rayon
const K = 0.52 // inclinaison : hauteur de l'ellipse / largeur
const H = 24 // épaisseur
const ECART = 12 // de combien une part choisie sort du camembert
const M = 16 // marge autour (place pour la part qui sort et l'ombre)
const CX = R + M
const CY = R * K + M
const TOUR = 2 * Math.PI
const LARGEUR = 2 * (R + M)
const HAUTEUR = 2 * R * K + H + 2 * M + 8

/** Point du bord de l'ellipse à l'angle t (0 = à droite, sens horaire à l'écran), descendu de dy. */
const pt = (t: number, dy = 0) => `${(CX + R * Math.cos(t)).toFixed(2)} ${(CY + R * K * Math.sin(t) + dy).toFixed(2)}`
const arc = (t: number, dy = 0, sens = 1) => `A ${R} ${(R * K).toFixed(2)} 0 0 ${sens} ${pt(t, dy)}`

/** Dessus d'une part, de l'angle a à b (coupé en deux arcs pour accepter une part de 100 %). */
function dessus(a: number, b: number) {
  const m = (a + b) / 2
  return `M ${CX} ${CY} L ${pt(a)} ${arc(m)} ${arc(b)} Z`
}

/** Côté visible d'une part : seulement la moitié avant de l'ellipse (sin > 0), descendue de l'épaisseur. */
function cotes(a: number, b: number) {
  const morceaux: string[] = []
  for (let k = -2; k <= 2; k++) {
    const u = Math.max(a, k * TOUR)
    const v = Math.min(b, k * TOUR + Math.PI)
    if (v - u > 1e-4) morceaux.push(`M ${pt(u)} ${arc(v)} L ${pt(v, H)} ${arc(u, H, 0)} Z`)
  }
  return morceaux.join(' ')
}

/**
 * Camembert 3D de la répartition des tâches entre les membres, et sa légende (une carte par membre).
 * En SVG : dessus de chaque part, côtés ombrés à l'avant, reflet et ombre portée. Il s'ouvre en tournant,
 * se fait tourner au doigt ; toucher une part (ou survoler sa carte) la fait sortir et affiche son détail.
 * La 3D déforme un peu les parts : les pourcentages exacts restent écrits dessous. Style : .camembert (styles.css).
 */
@Component({
  selector: 'ui-repartition',
  template: `
    @if (liste().length === 0) {
      <p class="discret">Personne n'a encore validé de tâche : la répartition s'affichera ici.</p>
    } @else {
      <div class="camembert">
        <svg
          [attr.viewBox]="'0 0 ' + largeur + ' ' + hauteur"
          role="img"
          [attr.aria-label]="resume()"
          (pointerdown)="saisir($event)"
          (pointermove)="tourner($event)"
          (pointerup)="lacher()"
          (pointercancel)="lacher()"
        >
          <defs>
            <filter id="camembert-flou" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="7" /></filter>
            <radialGradient id="camembert-reflet" cx="0.35" cy="0.3" r="0.75">
              <stop offset="0" class="clair" stop-opacity="0.45" />
              <stop offset="0.55" class="clair" stop-opacity="0.08" />
              <stop offset="1" class="clair" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="camembert-cote" gradientUnits="userSpaceOnUse" [attr.x1]="cx - r" [attr.x2]="cx + r" y1="0" y2="0">
              <stop offset="0" class="sombre" stop-opacity="0.45" />
              <stop offset="0.45" class="sombre" stop-opacity="0.05" />
              <stop offset="1" class="sombre" stop-opacity="0.5" />
            </linearGradient>
          </defs>
          <ellipse class="ombre" [attr.cx]="cx" [attr.cy]="cy + h + 8" [attr.rx]="r * 0.92" [attr.ry]="r * k * 0.8" filter="url(#camembert-flou)" />
          @for (p of formes(); track p.part.membre.id) {
            <g class="part" [class.active]="p.active" [style.transform]="p.decalage" (click)="choisir(p.part.membre.id)">
              <path class="cote" [attr.d]="p.cotes" [style.fill]="p.part.couleur" />
              <path class="cote" [attr.d]="p.cotes" fill="url(#camembert-cote)" />
              <path class="dessus" [attr.d]="p.dessus" [style.fill]="p.part.couleur" />
              <path class="reflet" [attr.d]="p.dessus" fill="url(#camembert-reflet)" />
            </g>
          }
        </svg>
        @if (choisi(); as c) {
          <div class="detail" aria-live="polite">
            <span class="pastille grosse" [style.background]="c.couleur"></span>
            <span class="pourcent">{{ c.pourcent }} %</span>
            <span class="qui"><b>{{ c.membre.id === moiId() ? c.membre.nom + ' (toi)' : c.membre.nom }}</b><small>{{ c.valeur }} pts</small></span>
          </div>
        }
        <p class="discret note-egal">Part égale : <b>{{ partEgale() }} % chacun</b>. Pas de classement, on voit si la charge est équilibrée.</p>
      </div>
      <div class="parts">
        @for (p of liste(); track p.membre.id) {
          <div class="carte-p" [class.moi]="p.membre.id === moiId()" [class.survol]="p.membre.id === actif()" (mouseenter)="actif.set(p.membre.id)" (click)="choisir(p.membre.id)">
            <div class="h">
              <span class="pastille" [style.background]="p.couleur"></span>
              <span>{{ p.membre.id === moiId() ? p.membre.nom + ' (toi)' : p.membre.nom }}</span>
              <span class="pts">{{ p.valeur }} pts</span>
              <span>{{ p.pourcent }} %</span>
            </div>
            <div class="jauge"><i [style.width.%]="p.pourcent" [style.background]="p.couleur"></i></div>
          </div>
        }
      </div>
    }
  `,
})
export class Repartition {
  membres = input.required<Membre[]>()
  moiId = input<number | null>(null)
  mesure = input<Mesure>('points')

  readonly largeur = LARGEUR
  readonly hauteur = HAUTEUR
  readonly cx = CX
  readonly cy = CY
  readonly r = R
  readonly k = K
  readonly h = H

  liste = computed(() => parts(this.membres(), this.mesure()))
  /** Membre dont la part est sortie (null : aucune). */
  actif = signal<number | null>(null)
  /** Rotation du camembert (radians), changée au doigt. Départ : première part en haut. */
  rotation = signal(-Math.PI / 2)
  /** Ouverture à l'arrivée sur la page, de 0 à 1. */
  progres = signal(0)

  private depart: { x: number; bouge: boolean } | null = null
  private glisse = false

  formes = computed(() => {
    const p = this.progres()
    const tour = TOUR * p
    const avec = this.liste().filter((x) => x.valeur > 0)
    const total = avec.reduce((s, x) => s + x.valeur, 0)
    let a = this.rotation() - (1 - p) * Math.PI // elle s'ouvre en tournant
    return avec.map((part) => {
      const b = a + (part.valeur / total) * tour
      const m = (a + b) / 2
      const active = part.membre.id === this.actif() && avec.length > 1
      const forme = {
        part,
        active,
        dessus: b - a > 1e-3 ? dessus(a, b) : '',
        cotes: cotes(a, b),
        decalage: active ? `translate(${(Math.cos(m) * ECART).toFixed(1)}px, ${(Math.sin(m) * K * ECART - 6).toFixed(1)}px)` : 'translate(0px, 0px)',
      }
      a = b
      return forme
    })
  })

  /** Au centre de l'attention : la part touchée, sinon le membre connecté s'il a des points, sinon la plus grosse part. */
  choisi = computed(
    () =>
      this.liste().find((p) => p.membre.id === this.actif()) ??
      this.liste().find((p) => p.membre.id === this.moiId() && p.valeur > 0) ??
      [...this.liste()].sort((a, b) => b.valeur - a.valeur)[0],
  )
  partEgale = computed(() => Math.round(100 / Math.max(1, this.membres().length)))
  resume = computed(() => 'Répartition : ' + this.liste().map((p) => `${p.membre.nom} ${p.pourcent} %`).join(', '))

  constructor() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.progres.set(1)
      return
    }
    const debut = performance.now()
    let id = 0
    const pas = (t: number) => {
      const x = Math.min(1, (t - debut) / 1100)
      this.progres.set(1 - Math.pow(1 - x, 3)) // départ vif, arrivée douce
      if (x < 1) id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(id))
  }

  choisir(id: number) {
    if (this.glisse) return // c'était un glissé pour tourner, pas un toucher
    this.actif.set(this.actif() === id ? null : id)
  }

  saisir(e: PointerEvent) {
    this.depart = { x: e.clientX, bouge: false }
    this.glisse = false
  }

  tourner(e: PointerEvent) {
    if (!this.depart) return
    const dx = e.clientX - this.depart.x
    if (!this.depart.bouge && Math.abs(dx) < 6) return
    if (!this.depart.bouge) (e.currentTarget as Element).setPointerCapture(e.pointerId)
    this.depart.bouge = this.glisse = true
    this.depart.x = e.clientX
    this.rotation.update((r) => r + dx / 70)
  }

  lacher() {
    this.depart = null
    setTimeout(() => (this.glisse = false)) // le clic qui suit un glissé est ignoré
  }
}
