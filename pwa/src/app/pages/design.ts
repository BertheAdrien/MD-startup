import { Component } from '@angular/core'
import type { Foyer, Tache } from '../api'
import { MARQUE } from '../marque'
import { LigneTache } from '../ui/ligne-tache'
import { Logo } from '../ui/logo'
import { Pastille } from '../ui/pastille'

/**
 * Page de référence du design (/design) : tous les tokens de theme.css et les composants de base.
 * Sert à vérifier d'un coup d'œil le rendu quand on applique la charte graphique.
 */
@Component({
  selector: 'app-design',
  imports: [Logo, Pastille, LigneTache],
  template: `
    <h1>Design</h1>
    <p class="discret">Tokens de <code>src/theme.css</code> et composants de base. Modifier le thème met à jour toute l'app.</p>

    <h2>Marque</h2>
    <p><ui-logo /> — {{ marque.slogan }}</p>

    <h2>Couleurs</h2>
    <div class="nuancier">
      @for (c of couleurs; track c) {
        <div>
          <span class="echantillon" [style.background]="'var(' + c + ')'"></span>
          <code>{{ c }}</code>
        </div>
      }
    </div>

    <h2>Typographie</h2>
    @for (t of tailles; track t) {
      <p [style.font-size]="'var(' + t + ')'" class="sans-marge">{{ t }} — Vaisselle, linge, poubelles</p>
    }
    <p class="discret">Texte discret</p>
    <p class="ok">Message de succès</p>
    <p class="erreur">Message d'erreur</p>

    <h2>Boutons</h2>
    <div class="ligne">
      <button>Principal</button>
      <button class="secondaire">Secondaire</button>
      <button class="lien">Lien</button>
      <button disabled>Désactivé</button>
    </div>
    <div class="ligne">
      <button class="gros">Gros <span class="etiquette">Gérant</span></button>
      <button class="petit">Petit</button>
      <a class="bouton secondaire" href="#">Lien en bouton</a>
    </div>

    <h2>Champs</h2>
    <label>Nom du foyer <input placeholder="Famille Martin" /></label>
    <label>Répétition <select><option>Tous les N jours</option></select></label>

    <h2>Carte et étiquette</h2>
    <div class="carte">Une carte <span class="etiquette">Acteur</span></div>

    <h2>Pastilles et tâches</h2>
    <div class="ligne">
      <ui-pastille [couleur]="{ r: 0, g: 120, b: 255 }" />
      <ui-pastille [couleur]="{ r: 255, g: 140, b: 0 }" [grosse]="true" />
    </div>
    <ul class="taches">
      @for (t of foyer.taches; track t.id) {
        <li ui-ligne-tache [tache]="t" [foyer]="foyer" [moiId]="2">
          @if (t.statut === 'faite') {
            <div class="actions"><button class="secondaire petit">Remettre à faire</button></div>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    .nuancier {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: var(--espace-3);
      font-size: var(--texte-xs);
    }
    .nuancier div {
      display: flex;
      align-items: center;
      gap: var(--espace-2);
    }
    .echantillon {
      flex: none;
      width: 32px;
      height: 32px;
      border-radius: var(--arrondi-s);
      border: var(--epaisseur-bord) solid var(--couleur-bord);
    }
    .sans-marge {
      margin: var(--espace-1) 0;
    }
  `,
})
export class Design {
  readonly marque = MARQUE
  readonly couleurs = [
    '--couleur-fond',
    '--couleur-surface',
    '--couleur-surface-alt',
    '--couleur-texte',
    '--couleur-texte-discret',
    '--couleur-bord',
    '--couleur-primaire',
    '--couleur-sur-primaire',
    '--couleur-succes',
    '--couleur-erreur',
    '--couleur-scene',
    '--couleur-led-eteinte',
  ]
  readonly tailles = ['--texte-3xl', '--texte-2xl', '--texte-xl', '--texte-l', '--texte-m', '--texte-s', '--texte-xs']

  private tache = (id: number, nom: string, r: number, g: number, b: number, faite: boolean): Tache => ({
    id,
    predefinieId: nom,
    nom,
    couleur: { r, g, b },
    recurrence: { type: 'intervalle', nbJours: 1 },
    minutes: 15,
    points: 10,
    statut: faite ? 'faite' : 'a_faire',
    faitePar: faite ? 2 : null,
    faiteA: faite ? new Date().toISOString() : null,
    prochaineLe: null,
  })

  readonly foyer: Foyer = {
    id: 1,
    nom: 'Exemple',
    membres: [{ id: 2, nom: 'Léo', role: 'acteur', points: 10, minutes: 15, nbTaches: 1 }],
    taches: [this.tache(1, 'Vaisselle', 0, 120, 255, false), this.tache(2, 'Poubelles', 255, 140, 0, true)],
    tacheCouranteId: 1,
  }
}
