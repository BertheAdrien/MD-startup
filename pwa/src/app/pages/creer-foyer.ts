import { Component, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, RouterLink } from '@angular/router'
import { api, messageErreur, type Role } from '../api'
import { choisirMembre } from '../session'

@Component({
  selector: 'app-creer-foyer',
  imports: [FormsModule, RouterLink],
  template: `
    <h1>Nouveau foyer</h1>
    <p class="discret">Attention : créer un foyer remplace le foyer actuel et ses tâches.</p>

    <label>
      Nom du foyer
      <input [(ngModel)]="nom" placeholder="Famille Martin" />
    </label>

    <h2>Membres</h2>
    @for (m of membres; track $index) {
      <div class="ligne">
        <input [(ngModel)]="m.nom" placeholder="Prénom" />
        <select [(ngModel)]="m.role">
          <option value="gerant">Gérant</option>
          <option value="acteur">Acteur</option>
        </select>
        <button class="lien" (click)="membres.splice($index, 1)" [disabled]="membres.length === 1">✕</button>
      </div>
    }
    <button class="secondaire" (click)="membres.push({ nom: '', role: 'acteur' })">+ Ajouter un membre</button>

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }

    <div class="pile espace">
      <button class="gros" (click)="creer()" [disabled]="envoi()">Créer le foyer</button>
      <a class="bouton lien" routerLink="/">Annuler</a>
    </div>
  `,
})
export class CreerFoyer {
  private router = inject(Router)
  nom = ''
  membres: { nom: string; role: Role }[] = [
    { nom: '', role: 'gerant' },
    { nom: '', role: 'acteur' },
  ]
  erreur = signal('')
  envoi = signal(false)

  async creer() {
    const membres = this.membres.filter((m) => m.nom.trim() !== '')
    this.erreur.set('')
    this.envoi.set(true)
    try {
      const foyer = await api.creerFoyer(this.nom, membres)
      // Le créateur du foyer est le premier gérant : on le connecte directement.
      choisirMembre(foyer.membres.find((m) => m.role === 'gerant')!.id)
      this.router.navigate(['/gerant'])
    } catch (e) {
      this.erreur.set(messageErreur(e))
    } finally {
      this.envoi.set(false)
    }
  }
}
