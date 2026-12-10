import { Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { api, messageErreur } from '../api'
import { suivreFoyer } from '../foyer-courant'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'

/** Gérant : les membres du foyer et l'ajout d'un membre (qui reçoit aussitôt son QR code). */
@Component({
  selector: 'app-membres',
  imports: [FormsModule, RouterLink, Entete, Icone],
  template: `
    @if (foyer(); as f) {
      <ui-entete titre="Membres" [sous]="f.nom + ' · ' + f.membres.length + ' membre(s)'" retour="/app/parametres" />

      @if (moi()?.role === 'gerant') {
        <div class="label" role="heading" aria-level="2"><span>Ajouter un membre</span></div>
        <div class="ligne">
          <input #champ [(ngModel)]="prenom" placeholder="Prénom" aria-label="Prénom du nouveau membre" (keyup.enter)="ajouter()" />
          <button class="petit" (click)="ajouter()" [disabled]="envoi() || !prenom.trim()">Ajouter</button>
        </div>
        <p class="note"><ui-icone nom="qr" [taille]="14" /> Il reçoit un QR code personnel pour relier son téléphone.</p>
      }

      <div class="label" role="heading" aria-level="2"><span>Le foyer</span><span>{{ f.membres.length }} membre(s)</span></div>
      <div class="liste">
        @for (m of f.membres; track m.id) {
          @if (moi()?.role === 'gerant') {
            <a class="l" [routerLink]="['/app/membres', m.id]">
              <span class="avatar" [class.gerant]="m.role === 'gerant'">{{ m.nom[0] }}</span>
              <span class="tx"><b>{{ m.nom }}{{ m.id === moi()?.id ? ' (moi)' : '' }}</b><small>{{ m.nbTaches }} tâche(s) faite(s) · {{ m.points }} pts</small></span>
              @if (m.role === 'gerant') { <span class="etiquette noire">Gérant</span> }
              <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
            </a>
          } @else {
            <div class="l">
              <span class="avatar" [class.gerant]="m.role === 'gerant'">{{ m.nom[0] }}</span>
              <span class="tx"><b>{{ m.nom }}{{ m.id === moi()?.id ? ' (moi)' : '' }}</b><small>{{ m.nbTaches }} tâche(s) faite(s)</small></span>
              @if (m.role === 'gerant') { <span class="etiquette noire">Gérant</span> }
            </div>
          }
        }
      </div>
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
    }
  `,
})
export class Membres {
  private router = inject(Router)
  private suivi = suivreFoyer(5000)
  foyer = this.suivi.foyer
  moi = this.suivi.moi
  erreur = this.suivi.erreur
  envoi = signal(false)
  prenom = ''
  private champ = viewChild<ElementRef<HTMLInputElement>>('champ')

  constructor() {
    // Ouvert depuis « + → Un membre » : le curseur est déjà dans le champ prénom
    if (inject(ActivatedRoute).snapshot.queryParamMap.has('ajout')) {
      const focus = () => this.champ()?.nativeElement.focus()
      afterNextRender(() => setTimeout(focus, 300))
    }
  }

  async ajouter() {
    this.envoi.set(true)
    try {
      const nouveau = await api.ajouterMembre(this.prenom)
      this.prenom = ''
      this.router.navigate(['/app/membres', nouveau.id]) // on affiche tout de suite son QR code
    } catch (e) {
      this.erreur.set(messageErreur(e))
    } finally {
      this.envoi.set(false)
    }
  }
}
