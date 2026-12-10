import { Component, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { api, depuisHex, messageErreur, type Membre, type TachePredefinie } from '../api'
import { enregistrerJeton, jeton } from '../session'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'
import { Invitation } from '../ui/invitation'
import { Pastille } from '../ui/pastille'
import { ReglagesTacheForm, formDepuisPredefinie, formValide, versReglages, type FormTache } from '../ui/reglages-tache'

/**
 * Création d'un foyer en 3 étapes :
 * 1. nom du foyer + prénom du gérant (cet appareil devient celui du gérant)
 * 2. choix des tâches du foyer dans la liste de base, avec leurs réglages
 * 3. ajout des acteurs : chacun reçoit un QR code personnel pour rejoindre le foyer
 */
@Component({
  selector: 'app-creer-foyer',
  imports: [FormsModule, Pastille, ReglagesTacheForm, Invitation, Entete, Icone],
  template: `
    @switch (etape()) {
      @case (1) {
        <ui-entete titre="créer le foyer" sous="le nom du foyer et le tien" retour="/app" [etiquette]="'Étape 1 sur 3'" />
        <label>
          Nom du foyer
          <input [(ngModel)]="nom" placeholder="Famille Martin, Coloc du 3e…" />
        </label>
        <label>
          Ton prénom (tu seras le gérant)
          <input [(ngModel)]="gerant" placeholder="Claire" />
        </label>
        @if (dejaRelie) {
          <p class="note"><ui-icone nom="bouclier" [taille]="14" /> Cet appareil est déjà relié à un foyer : il sera relié au nouveau à la place.</p>
        }
        <div class="pile">
          <button class="large" (click)="creer()" [disabled]="envoi() || !nom.trim() || !gerant.trim()">Continuer vers les tâches</button>
        </div>
      }

      @case (2) {
        <ui-entete titre="les tâches du foyer" sous="coche les tâches à confier au foyer" [etiquette]="'Étape 2 sur 3'" />
        <ul class="liste">
          @for (p of predefinies(); track p.id) {
            <li>
              <label class="l case">
                <input type="checkbox" [checked]="!!choix[p.id]" (change)="basculer(p)" />
                <ui-pastille [couleur]="choix[p.id] ? depuisHex(choix[p.id]!.couleur) : p.couleurSuggeree" />
                <span class="tx"><b>{{ p.nom }}</b></span>
              </label>
              @if (choix[p.id]; as f) {
                <div class="reglages">
                  <ui-reglages-tache [form]="f" [prises]="prisesSauf(p.id)" />
                </div>
              }
            </li>
          }
        </ul>
        <p class="note">Tu pourras en ajouter ou en retirer plus tard.</p>
        <div class="pile">
          <button class="large" (click)="ajouterTaches()" [disabled]="envoi() || !tachesValides()">
            {{ nbChoisies() === 0 ? 'Passer cette étape' : 'Ajouter ' + nbChoisies() + ' tâche(s)' }}
          </button>
        </div>
      }

      @case (3) {
        <ui-entete titre="les membres" sous="chacun reçoit un QR code personnel" [etiquette]="'Étape 3 sur 3'" />
        <div class="ligne">
          <input [(ngModel)]="prenom" placeholder="Prénom" aria-label="Prénom du membre" (keyup.enter)="ajouterMembre()" />
          <button class="petit" (click)="ajouterMembre()" [disabled]="envoi() || !prenom.trim()">Ajouter</button>
        </div>
        <p class="note"><ui-icone nom="qr" [taille]="14" /> En scannant son QR code, le téléphone du membre rejoint le foyer. Aucun compte.</p>
        @for (m of membres(); track m.id) {
          <div class="espace">
            <ui-invitation [membre]="m" />
          </div>
        }
        <div class="pile">
          <button class="large" (click)="terminer()">{{ membres().length === 0 ? 'Plus tard' : 'Terminer' }}</button>
        </div>
      }
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
    }
  `,
  styles: `
    label.case {
      flex-direction: row;
      margin: 0;
      color: var(--couleur-texte);
      font-size: var(--texte-m);
      cursor: pointer;
    }
    label.case input {
      width: var(--espace-5);
      min-height: var(--espace-5);
      accent-color: var(--couleur-accent);
    }
    .reglages {
      padding: 0 0 var(--espace-5);
      border-bottom: var(--epaisseur-bord) solid var(--couleur-trait);
    }
    .espace {
      margin-top: var(--espace-5);
    }
  `,
})
export class CreerFoyer {
  private router = inject(Router)
  readonly depuisHex = depuisHex
  readonly dejaRelie = !!jeton()

  etape = signal(1)
  envoi = signal(false)
  erreur = signal('')

  // Étape 1
  nom = ''
  gerant = ''

  // Étape 2 : réglages des tâches cochées, par id de tâche prédéfinie
  predefinies = signal<TachePredefinie[]>([])
  choix: Record<string, FormTache | undefined> = {}
  nbChoisies = () => Object.values(this.choix).filter(Boolean).length
  tachesValides = () => Object.entries(this.choix).every(([id, f]) => !f || formValide(f, this.prisesSauf(id)))
  /** Couleurs des autres tâches cochées : une couleur par tâche. */
  prisesSauf = (id: string) =>
    Object.entries(this.choix).flatMap(([autre, f]) => (f && autre !== id ? [f.couleur] : []))

  // Étape 3
  prenom = ''
  membres = signal<Membre[]>([])

  constructor() {
    api.tachesPredefinies().then((p) => this.predefinies.set(p)).catch((e) => this.erreur.set(messageErreur(e)))
  }

  async creer() {
    await this.action(async () => {
      const { jeton } = await api.creerFoyer(this.nom, this.gerant)
      enregistrerJeton(jeton)
      this.etape.set(2)
    })
  }

  basculer(p: TachePredefinie) {
    this.choix[p.id] = this.choix[p.id] ? undefined : formDepuisPredefinie(p, this.prisesSauf(p.id))
  }

  async ajouterTaches() {
    await this.action(async () => {
      // Dans l'ordre de la liste : c'est l'ordre de la boucle sur l'objet
      for (const p of this.predefinies()) {
        const f = this.choix[p.id]
        if (f) {
          await api.ajouterTache(p.id, versReglages(f))
          this.choix[p.id] = undefined // déjà ajoutée : pas de doublon si on réessaie après une erreur
        }
      }
      this.etape.set(3)
    })
  }

  async ajouterMembre() {
    await this.action(async () => {
      const m = await api.ajouterMembre(this.prenom)
      this.membres.update((l) => [...l, m])
      this.prenom = ''
    })
  }

  terminer() {
    this.router.navigate(['/app/gerant'])
  }

  private async action(fn: () => Promise<void>) {
    this.erreur.set('')
    this.envoi.set(true)
    try {
      await fn()
    } catch (e) {
      this.erreur.set(messageErreur(e))
    } finally {
      this.envoi.set(false)
    }
  }
}
