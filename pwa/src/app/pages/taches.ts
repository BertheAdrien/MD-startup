import { Component, computed } from '@angular/core'
import { RouterLink } from '@angular/router'
import { api, heure, libelleRecurrence, messageErreur, nomMembre, type Tache } from '../api'
import { libelleDifficulte } from '../difficultes'
import { suivreFoyer } from '../foyer-courant'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'
import { Pastille } from '../ui/pastille'

/** Accueil de chaque membre, gérant compris (maquette « salut lucas ») : tâches à faire, déjà faites, ses points. */
/** « jeudi 10 décembre » → « Jeudi 10 décembre » */
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

@Component({
  selector: 'app-taches',
  imports: [RouterLink, Entete, Icone, Pastille],
  template: `
    @if (foyer(); as f) {
      <ui-entete [titre]="'Salut ' + (moi()?.nom ?? '')" [sous]="date + ' · ' + aFaire().length + ' tâche(s) à faire'" />

      @if (f.taches.length === 0) {
        <p class="discret">Le gérant n'a pas encore ajouté de tâche.</p>
      } @else if (aFaire().length === 0) {
        <div class="carte-d fini">
          <span class="rond grand"><ui-icone nom="check" [taille]="24" [trait]="2.4" /></span>
          <h2>Tout est fait !</h2>
          <p>La lumière de l'objet est blanche : plus rien à faire pour l'instant.</p>
        </div>
      } @else {
        <div class="label" role="heading" aria-level="2"><span>À faire</span><span>{{ aFaire().length }}</span></div>
        @for (t of aFaire(); track t.id) {
          <div class="tache" [class.active]="t.id === f.tacheCouranteId">
            <ui-pastille [couleur]="t.couleur" [grosse]="true" />
            <div class="tx">
              <b>{{ t.nom }}</b>
              <small>{{ libelleRecurrence(t.recurrence) }} · {{ libelleDifficulte(t.difficulte) }} · {{ t.pointsGagnes }} points</small>
              @if (t.id === f.tacheCouranteId) {
                <span class="etiquette noire">Allumée sur l'objet en ce moment</span>
              }
              <div class="actions">
                <!-- Seul le gérant valide depuis son téléphone ; les autres passent leur carte sur l'objet -->
                @if (moi()?.role === 'gerant') {
                  <button class="petit" (click)="faite(t)">C'est fait !</button>
                }
                @if (t.conseils.length > 0) {
                  <a class="bouton secondaire petit" [routerLink]="['/app/taches', t.id]"><ui-icone nom="ampoule" [taille]="16" /> Conseils</a>
                }
              </div>
            </div>
          </div>
        }
      }

      @if (faites().length > 0) {
        <div class="label" role="heading" aria-level="2"><span>Déjà fait</span><span>{{ faites().length }}</span></div>
        <div class="liste">
          @for (t of faites(); track t.id) {
            <div class="l faite">
              <ui-pastille [couleur]="t.couleur" />
              <span class="tx"><b>{{ t.nom }}</b><small>Fait par {{ auteur(t) }} à {{ heure(t.faiteA) }}</small></span>
            </div>
          }
        </div>
      }

      <p class="note"><ui-icone nom="carte" [taille]="14" /> On valide une tâche en passant sa carte sur l'objet.</p>

      @if (moi(); as m) {
        <div class="total"><span>Mes points</span><b>{{ m.points }} pts</b></div>
      }

      <div class="pile">
        <a class="bouton secondaire large" routerLink="/app/objet"><ui-icone nom="ampoule" [taille]="18" /> Voir l'objet</a>
      </div>
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
    }
  `,
  styles: `
    .fini {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: var(--espace-5) var(--espace-4);
    }
    .fini h2 {
      margin: var(--espace-3) 0 0;
    }
    .rond.grand {
      width: calc(var(--taille-rond) * 1.5);
      height: calc(var(--taille-rond) * 1.5);
    }
  `,
})
export class Taches {
  readonly heure = heure
  readonly libelleRecurrence = libelleRecurrence
  readonly libelleDifficulte = libelleDifficulte
  readonly date = majuscule(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))

  private suivi = suivreFoyer(3000)
  foyer = this.suivi.foyer
  moi = this.suivi.moi
  erreur = this.suivi.erreur
  aFaire = computed(() => this.foyer()?.taches.filter((t) => t.statut === 'a_faire') ?? [])
  faites = computed(() => this.foyer()?.taches.filter((t) => t.statut === 'faite') ?? [])

  auteur(t: Tache) {
    return t.faitePar === this.moi()?.id ? 'toi' : nomMembre(this.foyer()!, t.faitePar)
  }

  /** Le gérant valide une tâche qu'il a faite, depuis son téléphone (sans passer par l'objet). */
  async faite(t: Tache) {
    try {
      await api.valider(t.id)
      await this.suivi.charger()
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }
}
