import { Component, computed } from '@angular/core'
import { RouterLink } from '@angular/router'
import { MARQUE } from '../marque'
import { jeton } from '../session'
import { choisirTheme, theme, type Theme } from '../theme'
import { Deconnexion } from '../ui/deconnexion'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'
import { suivreFoyer } from '../foyer-courant'

/** Réglages (maquette « réglages ») : apparence, membres, objet, informations légales, délier l'appareil. */
@Component({
  selector: 'app-parametres',
  imports: [RouterLink, Deconnexion, Entete, Icone],
  template: `
    <ui-entete titre="Réglages" [sous]="sousTitre()" [retour]="relie() ? null : '/app'" />

    <div class="label" role="heading" aria-level="2"><span>Apparence</span></div>
    <div class="seg" role="radiogroup" aria-label="Thème">
      @for (t of themes; track t.id) {
        <button type="button" role="radio" [attr.aria-checked]="theme() === t.id" (click)="choisirTheme(t.id)">{{ t.libelle }}</button>
      }
    </div>
    <p class="note">« Système » suit le réglage du téléphone.</p>

    @if (relie()) {
      <div class="label" role="heading" aria-level="2"><span>Foyer</span></div>
      <div class="bloc">
        <a class="l" routerLink="/app/membres">
          <span class="rond"><ui-icone nom="gens" [taille]="18" /></span>
          <span class="tx"><b>Membres</b><small>{{ foyer()?.membres?.length ?? '…' }} membre(s){{ gerant() ? ' · QR codes et rôles' : '' }}</small></span>
          <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
        </a>
        @if (gerant()) {
          <a class="l" routerLink="/app/membres" [queryParams]="{ ajout: 1 }">
            <span class="rond"><ui-icone nom="ajoutp" [taille]="18" /></span>
            <span class="tx"><b>Ajouter un membre</b></span>
            <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
          </a>
        }
      </div>

      <div class="label" role="heading" aria-level="2"><span>Objet</span></div>
      <div class="bloc">
        <a class="l" routerLink="/app/objet">
          <span class="rond"><ui-icone nom="ampoule" [taille]="18" /></span>
          <span class="tx"><b>Ouvrir le simulateur</b><small>L'objet en 3D, ses boutons et le lecteur de carte</small></span>
          <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
        </a>
      </div>
    }

    <div class="label" role="heading" aria-level="2"><span>Informations</span></div>
    <div class="bloc">
      <a class="l" routerLink="/app/mentions-legales">
        <span class="tx"><b>Mentions légales et données personnelles</b></span>
        <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
      </a>
      <a class="l" routerLink="/app/accessibilite">
        <span class="tx"><b>Accessibilité</b></span>
        <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
      </a>
      @if (!dansLeTelephone) {
        <a class="l lien-demo" routerLink="/demo">
          <span class="tx"><b>Démo sur grand écran</b><small>L'appli et l'objet côte à côte</small></span>
          <span class="chev"><ui-icone nom="chev" [taille]="14" /></span>
        </a>
      }
    </div>
    <p class="note">{{ marque.nom }} · prototype de démonstration</p>

    @if (relie()) {
      <ui-deconnexion [gerant]="gerant()" />
    }
  `,
})
export class Parametres {
  readonly marque = MARQUE
  readonly theme = theme
  readonly choisirTheme = choisirTheme
  readonly dansLeTelephone = window.self !== window.top
  readonly themes: { id: Theme; libelle: string }[] = [
    { id: 'clair', libelle: 'Clair' },
    { id: 'sombre', libelle: 'Sombre' },
    { id: 'auto', libelle: 'Système' },
  ]
  readonly relie = computed(() => !!jeton())
  private suivi = jeton() ? suivreFoyer(30000) : null
  moi = computed(() => this.suivi?.moi() ?? null)
  foyer = computed(() => this.suivi?.foyer() ?? null)
  gerant = computed(() => this.moi()?.role === 'gerant')
  sousTitre = computed(() => {
    const m = this.moi()
    const f = this.foyer()
    return m && f ? `${f.nom} · ${m.nom}, ${m.role === 'gerant' ? 'gérant' : 'membre'}` : 'Cet appareil'
  })
}
