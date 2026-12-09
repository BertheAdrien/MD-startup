import { Component, computed, input } from '@angular/core'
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

/**
 * Camembert (anneau) de la répartition des tâches entre les membres + légende.
 * Rendu en SVG : chaque part est un arc du cercle (stroke-dasharray). Style dans styles.css (.repartition).
 */
@Component({
  selector: 'ui-repartition',
  template: `
    @if (liste().length === 0) {
      <p class="discret">Personne n'a encore validé de tâche : la répartition s'affichera ici.</p>
    } @else {
      <div class="repartition">
        <svg viewBox="0 0 42 42" role="img" [attr.aria-label]="resume()">
          <circle class="fond" cx="21" cy="21" r="15.9155" />
          @for (a of arcs(); track a.part.membre.id) {
            <circle
              cx="21"
              cy="21"
              r="15.9155"
              [style.stroke]="a.part.couleur"
              [attr.stroke-dasharray]="a.longueur + ' ' + (100 - a.longueur)"
              [attr.stroke-dashoffset]="a.decalage"
            />
          }
        </svg>
        <ul class="legende">
          @for (p of liste(); track p.membre.id) {
            <li [class.moi]="p.membre.id === moiId()">
              <span class="pastille" [style.background]="p.couleur"></span>
              <span class="large">{{ p.membre.id === moiId() ? p.membre.nom + ' (toi)' : p.membre.nom }}</span>
              <strong>{{ p.pourcent }} %</strong>
            </li>
          }
        </ul>
      </div>
    }
  `,
})
export class Repartition {
  membres = input.required<Membre[]>()
  moiId = input<number | null>(null)
  mesure = input<Mesure>('points')

  liste = computed(() => parts(this.membres(), this.mesure()))

  /** Le cercle a un périmètre de 100 (r = 100 / 2π) : longueur d'un arc = son pourcentage. Départ en haut (offset 25). */
  arcs = computed(() => {
    let cumul = 0
    return this.liste()
      .filter((p) => p.valeur > 0)
      .map((part) => {
        const total = this.liste().reduce((s, p) => s + p.valeur, 0)
        const longueur = (part.valeur / total) * 100
        const arc = { part, longueur, decalage: 25 - cumul }
        cumul += longueur
        return arc
      })
  })

  resume = computed(() => 'Répartition : ' + this.liste().map((p) => `${p.membre.nom} ${p.pourcent} %`).join(', '))
}
