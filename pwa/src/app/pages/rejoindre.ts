import { Component, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { ErreurApi, api, messageErreur, type Foyer, type Membre } from '../api'
import { enregistrerJeton, jeton } from '../session'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'

/**
 * Page ouverte par le QR code d'un membre : /app/rejoindre#<jeton>.
 * Le jeton est enregistré sur l'appareil, qui est désormais celui de ce membre.
 */
@Component({
  selector: 'app-rejoindre',
  imports: [Entete, Icone],
  template: `
    @if (bienvenue(); as b) {
      <ui-entete titre="Rejoindre un foyer" sous="Sur ton propre téléphone" [etiquette]="'Nouveau membre'" />
      <div class="carte-d">
        <div class="tete">
          <span class="rond"><ui-icone nom="maison" [taille]="18" /></span>
          <span class="etiquette">Foyer trouvé <ui-icone nom="check" [taille]="12" [trait]="2.4" /></span>
        </div>
        <h3>{{ b.foyer.nom }}</h3>
        <p>Tu rejoins en tant que {{ b.membre.nom }}.</p>
        <span class="avatars">
          @for (m of b.foyer.membres.slice(0, 5); track m.id) {
            <span class="avatar" [class.gerant]="m.role === 'gerant'">{{ m.nom[0] }}</span>
          }
          {{ b.foyer.membres.length }} membre(s)
        </span>
      </div>
      <p class="note"><ui-icone nom="bouclier" [taille]="14" /> Aucun compte : ce téléphone est relié à ton profil.</p>
      <div class="pile">
        <button class="large" (click)="continuer(b.membre)">Continuer</button>
      </div>
    } @else if (erreur()) {
      <ui-entete titre="Oups" />
      <p class="erreur" role="alert">{{ erreur() }}</p>
      <div class="pile">
        <button class="secondaire large" (click)="accueil()">Retour à l'accueil</button>
      </div>
    } @else {
      <p class="discret">Connexion au foyer…</p>
    }
  `,
  styles: `
    .avatars {
      display: inline-flex;
      align-items: center;
      gap: var(--espace-1);
      margin-top: var(--espace-3);
      padding: var(--espace-1) var(--espace-3) var(--espace-1) var(--espace-1);
      border-radius: var(--arrondi-rond);
      background: var(--couleur-sur-degrade);
      font-size: var(--texte-xs);
      font-weight: var(--graisse-forte);
    }
    .avatars .avatar {
      width: var(--espace-5);
      height: var(--espace-5);
      font-size: var(--texte-xs);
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
