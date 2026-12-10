import { Component, computed } from '@angular/core'
import { RouterLink } from '@angular/router'
import { suivreFoyer } from '../foyer-courant'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'
import { LigneTache } from '../ui/ligne-tache'

/**
 * Tâches du foyer, vue du gérant (maquette « tâches du foyer ») : routines puis tâches ponctuelles.
 * Un appui sur une tâche ouvre sa page (réglages, validation, retrait). Ajouter : bouton + de la barre du bas.
 */
@Component({
  selector: 'app-gerant',
  imports: [RouterLink, Entete, Icone, LigneTache],
  template: `
    @if (foyer(); as f) {
      @if (moi()?.role !== 'gerant') {
        <ui-entete titre="tâches du foyer" />
        <p>Cet écran est réservé au gérant du foyer.</p>
        <a class="bouton large" routerLink="/app/taches">Voir mes tâches</a>
      } @else {
        <ui-entete titre="tâches du foyer" [sous]="f.nom + ' · vue gérant'">
          <span class="etiquette">{{ jour }}</span>
          <span class="etiquette">{{ restantes() }} à faire</span>
        </ui-entete>

        @if (routines().length > 0) {
          <div class="label" role="heading" aria-level="2"><span>Routines</span><span>{{ routines().length }} tâche(s)</span></div>
          <div class="liste">
            @for (t of routines(); track t.id) {
              <a class="l" ui-ligne-tache [routerLink]="['/app/gerant/taches', t.id]" [tache]="t" [foyer]="f" [moiId]="moi()!.id"></a>
            }
          </div>
        }
        @if (ponctuelles().length > 0) {
          <div class="label" role="heading" aria-level="2"><span>Ponctuelles</span><span>{{ ponctuelles().length }} tâche(s)</span></div>
          <div class="liste">
            @for (t of ponctuelles(); track t.id) {
              <a class="l" ui-ligne-tache [routerLink]="['/app/gerant/taches', t.id]" [tache]="t" [foyer]="f" [moiId]="moi()!.id"></a>
            }
          </div>
        }
        @if (f.taches.length === 0) {
          <p class="discret">Aucune tâche pour l'instant.</p>
        }
        <p class="note"><ui-icone nom="plus" [taille]="14" /> Ajouter une tâche ou un membre : bouton + en bas.</p>

        <div class="pile">
          <a class="bouton secondaire large" routerLink="/app/objet"><ui-icone nom="ampoule" [taille]="18" /> Voir l'objet</a>
        </div>
      }
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
    }
  `,
})
export class Gerant {
  private suivi = suivreFoyer(3000)
  foyer = this.suivi.foyer
  moi = this.suivi.moi
  erreur = this.suivi.erreur

  readonly jour = new Date().toLocaleDateString('fr-FR', { weekday: 'long' }).replace(/^./, (c) => c.toUpperCase())
  restantes = computed(() => this.foyer()?.taches.filter((t) => t.statut === 'a_faire').length ?? 0)
  routines = computed(() => this.foyer()?.taches.filter((t) => t.recurrence.type !== 'aucune') ?? [])
  ponctuelles = computed(() => this.foyer()?.taches.filter((t) => t.recurrence.type === 'aucune') ?? [])
}
