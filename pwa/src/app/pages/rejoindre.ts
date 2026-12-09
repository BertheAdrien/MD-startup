import { Component, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { ErreurApi, api, messageErreur, type Foyer, type Membre } from '../api'
import { enregistrerJeton, jeton } from '../session'

/**
 * Page ouverte par le QR code d'un membre : /app/rejoindre#<jeton>.
 * Le jeton est enregistré sur l'appareil, qui est désormais celui de ce membre.
 */
@Component({
  selector: 'app-rejoindre',
  template: `
    @if (bienvenue(); as b) {
      <h1>Bienvenue {{ b.membre.nom }} !</h1>
      <p>Tu fais maintenant partie du foyer <strong>{{ b.foyer.nom }}</strong>.</p>
      <p class="discret">Ce téléphone s'en souviendra : pas de compte, pas de mot de passe.</p>
      <div class="pile espace">
        <button class="gros" (click)="continuer(b.membre)">Voir les tâches</button>
      </div>
    } @else if (erreur()) {
      <h1>Oups</h1>
      <p class="erreur">{{ erreur() }}</p>
      <button class="secondaire" (click)="accueil()">Retour à l'accueil</button>
    } @else {
      <p class="discret">Connexion au foyer…</p>
    }
  `,
})
export class Rejoindre {
  private router = inject(Router)
  bienvenue = signal<{ membre: Membre; foyer: Foyer } | null>(null)
  erreur = signal('')

  constructor() {
    const nouveau = location.hash.slice(1)
    history.replaceState(null, '', location.pathname) // le jeton ne reste pas dans la barre d'adresse
    this.rejoindre(nouveau)
  }

  private async rejoindre(nouveau: string) {
    if (!nouveau) {
      this.erreur.set('Lien incomplet : scanne à nouveau le QR code.')
      return
    }
    const ancien = jeton()
    enregistrerJeton(nouveau)
    try {
      this.bienvenue.set(await api.moi())
    } catch (e) {
      enregistrerJeton(ancien) // QR invalide : l'appareil reste relié à son foyer précédent
      this.erreur.set(
        e instanceof ErreurApi && e.status === 401
          ? "Ce QR code n'est plus valable. Demande un nouveau QR code au gérant de ton foyer."
          : messageErreur(e),
      )
    }
  }

  continuer(m: Membre) {
    this.router.navigate([m.role === 'gerant' ? '/app/gerant' : '/app/taches'])
  }

  accueil() {
    this.router.navigate(['/app'])
  }
}
