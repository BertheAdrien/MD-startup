import { Component, computed, inject, signal } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { api, lienFiche, messageErreur, type Fiche as FicheInfo } from '../api'
import { suivreFoyer } from '../foyer-courant'
import { EditionFiche, ficheValide, formDepuisFiche, versContenu, type FormFiche } from '../ui/edition-fiche'
import { QrCode } from '../ui/qr-code'

/**
 * Une fiche d'info : ses conseils. C'est la page ouverte en scannant le sticker collé sur l'appareil
 * (le téléphone doit avoir rejoint le foyer). Le gérant y modifie la fiche et imprime son QR code.
 */
@Component({
  selector: 'app-fiche',
  imports: [RouterLink, EditionFiche, QrCode],
  template: `
    <a class="pas-imprime" routerLink="/app/fiches">← Tous les conseils</a>

    @if (fiche(); as f) {
      @if (edition(); as e) {
        <div class="carte espace-petit">
          <ui-edition-fiche [form]="e" />
          <div class="ligne">
            <button (click)="enregistrer()" [disabled]="!ficheValide(e)">Enregistrer</button>
            <button class="secondaire" (click)="edition.set(null)">Annuler</button>
            <button class="lien" (click)="supprimer()">Retirer la fiche</button>
          </div>
        </div>
      } @else {
        <h1>{{ f.titre }}</h1>
        <ul class="conseils">
          @for (c of f.conseils; track $index) {
            <li>{{ c }}</li>
          }
        </ul>
      }

      @if (gerant() && !edition()) {
        <div class="ligne pas-imprime">
          <button class="secondaire" (click)="edition.set(formDepuisFiche(f))">Modifier</button>
        </div>

        <h2 class="pas-imprime">Sticker à coller</h2>
        <div class="sticker carte">
          <ui-qr-code [texte]="lien()" />
          <strong>{{ f.titre }}</strong>
          <small class="discret">Scanne-moi pour les conseils</small>
        </div>
        <div class="ligne centre pas-imprime">
          <button (click)="imprimer()">Imprimer le QR code</button>
        </div>
      }
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class Fiche {
  readonly ficheValide = ficheValide
  readonly formDepuisFiche = formDepuisFiche

  private router = inject(Router)
  private id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'))
  private suivi = suivreFoyer(10000)
  gerant = computed(() => this.suivi.moi()?.role === 'gerant')
  erreur = signal('')
  fiche = signal<FicheInfo | null>(null)
  edition = signal<FormFiche | null>(null)
  lien = computed(() => lienFiche(this.id))

  constructor() {
    api
      .fiche(this.id)
      .then((f) => this.fiche.set(f))
      .catch((e) => this.erreur.set(messageErreur(e)))
  }

  async enregistrer() {
    try {
      this.fiche.set(await api.modifierFiche(this.id, versContenu(this.edition()!)))
      this.edition.set(null)
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }

  async supprimer() {
    if (!confirm(`Retirer la fiche « ${this.fiche()!.titre} » ? Son QR code ne marchera plus.`)) return
    try {
      await api.supprimerFiche(this.id)
      this.router.navigate(['/app/fiches'])
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }

  imprimer() {
    window.print() // styles.css : seul le sticker est imprimé
  }
}
