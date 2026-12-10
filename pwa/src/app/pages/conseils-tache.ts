import { Component, computed, inject } from '@angular/core'
import { ActivatedRoute } from '@angular/router'
import { libelleDifficulte } from '../difficultes'
import { Entete } from '../ui/entete'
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
  imports: [Pastille, QrCode, Entete],
  template: `
    @if (tache(); as t) {
      <ui-entete [titre]="t.nom" sous="Conseils pratiques" [retour]="gerant() ? '/app/gerant/taches/' + t.id : '/app/taches'">
        <span class="etiquette"><ui-pastille [couleur]="t.couleur" /> {{ libelleDifficulte(t.difficulte) }} · {{ t.pointsGagnes }} pts</span>
      </ui-entete>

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
        <p class="note pas-imprime">Pour modifier ces conseils : ouvre la tâche dans « Tâches du foyer ».</p>

        <div class="label pas-imprime" role="heading" aria-level="2"><span>QR code à coller sur l'appareil</span></div>
        <div class="carte-d sticker">
          <div class="qr"><ui-qr-code [texte]="lien()" [description]="'QR code vers les conseils : ' + t.nom" /></div>
          <h3>{{ t.nom }}</h3>
          <p>Scanne-moi pour les conseils.</p>
        </div>
        <div class="pile pas-imprime">
          <button class="large" (click)="imprimer()">Imprimer le QR code</button>
        </div>
      }
    } @else if (foyer() && !erreur()) {
      <ui-entete titre="Tâche introuvable" retour="/app/taches" />
      <p class="discret">Cette tâche n'existe plus dans le foyer.</p>
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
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
  readonly libelleDifficulte = libelleDifficulte
  lien = computed(() => lienConseils(this.id))

  imprimer() {
    window.print() // styles.css : seul le sticker est imprimé
  }
}
