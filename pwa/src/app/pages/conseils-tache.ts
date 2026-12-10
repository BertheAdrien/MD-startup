import { Component, computed, inject } from '@angular/core'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { lienConseils } from '../api'
import { suivreFoyer } from '../foyer-courant'
import { Pastille } from '../ui/pastille'
import { QrCode } from '../ui/qr-code'

/**
 * Conseils d'une tâche (machine à laver, tri…). C'est la page ouverte en scannant le sticker collé sur l'appareil
 * (le téléphone doit avoir rejoint le foyer). Le gérant y imprime le QR code ; il écrit les conseils dans les
 * réglages de la tâche (espace gérant).
 */
@Component({
  selector: 'app-conseils-tache',
  imports: [RouterLink, Pastille, QrCode],
  template: `
    <a class="pas-imprime" routerLink="/app/taches">← Tâches du jour</a>

    @if (tache(); as t) {
      <h1 class="ligne"><ui-pastille [couleur]="t.couleur" [grosse]="true" /> {{ t.nom }}</h1>

      @if (t.conseils.length > 0) {
        <ul class="conseils">
          @for (c of t.conseils; track $index) {
            <li>{{ c }}</li>
          }
        </ul>
      } @else {
        <p class="discret">Pas encore de conseils pour cette tâche.</p>
      }

      @if (gerant()) {
        <p class="discret pas-imprime">Pour modifier ces conseils : espace gérant, « Modifier » sur la tâche.</p>
        <div class="ligne pas-imprime">
          <a class="bouton secondaire" routerLink="/app/gerant">Espace gérant</a>
        </div>

        <h2 class="pas-imprime">Sticker à coller sur l'appareil</h2>
        <div class="sticker carte">
          <ui-qr-code [texte]="lien()" />
          <strong>{{ t.nom }}</strong>
          <small class="discret">Scanne-moi pour les conseils</small>
        </div>
        <div class="ligne centre pas-imprime">
          <button (click)="imprimer()">Imprimer le QR code</button>
        </div>
      }
    } @else if (foyer() && !erreur()) {
      <p class="erreur">Cette tâche n'existe plus dans le foyer.</p>
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class ConseilsTache {
  private id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'))
  private suivi = suivreFoyer(10000)
  foyer = this.suivi.foyer
  erreur = this.suivi.erreur
  tache = computed(() => this.foyer()?.taches.find((t) => t.id === this.id))
  gerant = computed(() => this.suivi.moi()?.role === 'gerant')
  lien = computed(() => lienConseils(this.id))

  imprimer() {
    window.print() // styles.css : seul le sticker est imprimé
  }
}
