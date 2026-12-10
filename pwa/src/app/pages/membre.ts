import { Component, computed, inject, signal } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { api, messageErreur, type Membre as MembreFoyer, type Role } from '../api'
import { suivreFoyer } from '../foyer-courant'
import { Entete } from '../ui/entete'
import { Invitation } from '../ui/invitation'

/** Gérant : un membre (maquette « qr code de lucas ») : son QR code, son rôle, régénérer, retirer. */
@Component({
  selector: 'app-membre',
  imports: [Entete, Invitation],
  template: `
    @if (membre(); as m) {
      <ui-entete [titre]="'qr code de ' + m.nom" [sous]="foyer()!.nom + ' · rien que pour ' + m.nom" retour="/app/membres"
        [etiquette]="m.role === 'gerant' ? 'Gérant' : 'Membre'" />

      @if (m.id === moi()?.id) {
        <p class="note">Ton QR code : il te permet de retrouver ton foyer sur un autre appareil. Garde-le.</p>
      }
      <ui-invitation [membre]="m" />

      <div class="label" role="heading" aria-level="2"><span>Gérer</span></div>
      <div class="bloc">
        <div class="l">
          <span class="tx"><b>{{ m.nbTaches }} tâche(s) faite(s)</b><small>{{ m.points }} points gagnés</small></span>
        </div>
        @if (m.role === 'acteur') {
          <button class="l" (click)="changerRole(m, 'gerant')" [disabled]="envoi()">
            <span class="tx"><b>Nommer gérant</b><small>Il pourra gérer les tâches et les membres</small></span>
          </button>
        } @else if (nbGerants() > 1) {
          <button class="l" (click)="changerRole(m, 'acteur')" [disabled]="envoi()">
            <span class="tx"><b>{{ m.id === moi()?.id ? 'Ne plus être gérant' : 'Retirer le rôle de gérant' }}</b></span>
          </button>
        }
        <button class="l" (click)="regenerer(m)" [disabled]="envoi()">
          <span class="tx"><b>Nouveau QR code</b><small>L'ancien ne marchera plus</small></span>
        </button>
      </div>
      @if (m.id !== moi()?.id) {
        <div class="pile">
          <button class="lien" (click)="retirer(m)" [disabled]="envoi()">Retirer {{ m.nom }} du foyer</button>
        </div>
      }
      <div class="pile">
        <button class="large" (click)="terminer()">Terminé</button>
      </div>
    } @else if (foyer() && !erreur()) {
      <ui-entete titre="membre introuvable" retour="/app/membres" />
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
    }
  `,
})
export class Membre {
  private router = inject(Router)
  private id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'))
  private suivi = suivreFoyer(5000)
  foyer = this.suivi.foyer
  moi = this.suivi.moi
  erreur = this.suivi.erreur
  envoi = signal(false)
  membre = computed(() => this.foyer()?.membres.find((m) => m.id === this.id))
  nbGerants = computed(() => this.foyer()?.membres.filter((m) => m.role === 'gerant').length ?? 0)

  terminer() {
    this.router.navigate(['/app/membres'])
  }

  changerRole(m: MembreFoyer, role: Role) {
    const message =
      role === 'gerant'
        ? `Nommer ${m.nom} gérant ? Il pourra gérer les tâches et les membres du foyer.`
        : m.id === this.moi()?.id
          ? "Ne plus être gérant ? Tu n'auras plus accès à la gestion du foyer."
          : `Retirer le rôle de gérant à ${m.nom} ?`
    if (confirm(message)) this.action(() => api.changerRole(m.id, role))
  }

  regenerer(m: MembreFoyer) {
    if (confirm(`Nouveau QR code pour ${m.nom} ? L'ancien ne fonctionnera plus.`)) this.action(() => api.regenerer(m.id))
  }

  async retirer(m: MembreFoyer) {
    if (!confirm(`Retirer ${m.nom} du foyer ?`)) return
    if (await this.action(() => api.supprimerMembre(m.id))) this.router.navigate(['/app/membres'])
  }

  private async action(fn: () => Promise<unknown>): Promise<boolean> {
    this.envoi.set(true)
    try {
      await fn()
      await this.suivi.charger()
      return true
    } catch (e) {
      this.erreur.set(messageErreur(e))
      return false
    } finally {
      this.envoi.set(false)
    }
  }
}
