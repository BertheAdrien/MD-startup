import { Component, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, RouterLink } from '@angular/router'
import { api, messageErreur, type Membre, type TachePredefinie } from '../api'
import { enregistrerJeton, jeton } from '../session'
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
  imports: [FormsModule, RouterLink, Pastille, ReglagesTacheForm, Invitation],
  template: `
    <p class="discret">Étape {{ etape() }} sur 3</p>

    @switch (etape()) {
      @case (1) {
        <h1>Nouveau foyer</h1>
        <label>
          Nom du foyer
          <input [(ngModel)]="nom" placeholder="Famille Martin, Coloc du 3e…" />
        </label>
        <label>
          Ton prénom (tu seras le gérant)
          <input [(ngModel)]="gerant" placeholder="Claire" />
        </label>
        @if (dejaRelie) {
          <p class="discret">Cet appareil est déjà relié à un foyer : il sera relié au nouveau à la place.</p>
        }
        <div class="pile espace">
          <button class="gros" (click)="creer()" [disabled]="envoi() || !nom.trim() || !gerant.trim()">Continuer</button>
          <a class="bouton lien" routerLink="/app">Annuler</a>
        </div>
      }

      @case (2) {
        <h1>Les tâches du foyer</h1>
        <p class="discret">Coche les tâches à confier au foyer. Tu pourras en ajouter ou en retirer plus tard.</p>
        <ul class="taches">
          @for (p of predefinies(); track p.id) {
            <li class="choix" [class.coche]="!!choix[p.id]">
              <label class="case">
                <input type="checkbox" [checked]="!!choix[p.id]" (change)="basculer(p)" />
                <ui-pastille [couleur]="p.couleurSuggeree" />
                <strong>{{ p.nom }}</strong>
              </label>
              @if (choix[p.id]; as f) {
                <ui-reglages-tache [form]="f" [prises]="prisesSauf(p.id)" />
              }
            </li>
          }
        </ul>
        <div class="pile espace">
          <button class="gros" (click)="ajouterTaches()" [disabled]="envoi() || !tachesValides()">
            {{ nbChoisies() === 0 ? 'Passer cette étape' : 'Ajouter ' + nbChoisies() + ' tâche(s)' }}
          </button>
        </div>
      }

      @case (3) {
        <h1>Les membres</h1>
        <p class="discret">
          Ajoute les personnes du foyer. Chacune reçoit un QR code : en le scannant, son téléphone rejoint le foyer.
        </p>
        <div class="ligne">
          <input [(ngModel)]="prenom" placeholder="Prénom" (keyup.enter)="ajouterMembre()" />
          <button (click)="ajouterMembre()" [disabled]="envoi() || !prenom.trim()">Ajouter</button>
        </div>
        @for (m of membres(); track m.id) {
          <div class="carte espace-petit">
            <strong>{{ m.nom }}</strong>
            <ui-invitation [membre]="m" />
          </div>
        }
        <div class="pile espace">
          <button class="gros" (click)="terminer()">{{ membres().length === 0 ? 'Plus tard' : 'Terminer' }}</button>
        </div>
      }
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class CreerFoyer {
  private router = inject(Router)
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
