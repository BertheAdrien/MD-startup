import { Component } from '@angular/core'
import type { Foyer, Tache } from '../api'
import { MARQUE } from '../marque'
import { LigneTache } from '../ui/ligne-tache'
import { Logo } from '../ui/logo'
import { Pastille } from '../ui/pastille'
import { Repartition } from '../ui/repartition'
import { BoutonTheme } from '../ui/bouton-theme'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'

/**
 * Page de référence du design (/design) : tous les tokens de theme.css et les composants de base.
 * Sert à vérifier d'un coup d'œil le rendu quand on applique la charte graphique.
 */
@Component({
  selector: 'app-design',
  imports: [Logo, Pastille, LigneTache, Repartition, BoutonTheme, Entete, Icone],
  template: `
    <ui-entete titre="Design" sous="Tokens de src/theme.css et composants de base" [etiquette]="'Référence'" />
    <p class="ligne">Mode clair / sombre : <ui-bouton-theme /></p>

    <h2>Marque</h2>
    <ui-logo [petit]="true" /><p class="discret">{{ marque.slogan }}</p>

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
    <p class="erreur" role="alert">Message d'erreur</p>

    <h2>Boutons</h2>
    <div class="pile">
      <button class="large">Principal</button>
      <button class="secondaire large">Secondaire</button>
    </div>
    <div class="ligne">
      <button class="petit">Petit</button>
      <button class="secondaire petit">Petit secondaire</button>
      <button class="lien">Lien</button>
      <button disabled>Désactivé</button>
    </div>

    <h2>Champs</h2>
    <label>Nom du foyer <input placeholder="Famille Martin" /></label>
    <label>Tâche <select><option>Faire la vaisselle</option></select></label>
    <div class="label" role="heading" aria-level="2"><span>Choix segmenté</span></div>
    <div class="seg" role="radiogroup" aria-label="Exemple">
      <button role="radio" aria-checked="false">Facile ×1</button>
      <button role="radio" aria-checked="true">Moyen ×1,25</button>
      <button role="radio" aria-checked="false">Difficile ×1,5</button>
    </div>

    <h2>Cartes et étiquettes</h2>
    <div class="carte-d">
      <div class="tete"><span class="rond"><ui-icone nom="maison" [taille]="18" /></span><span class="etiquette">Sans compte</span></div>
      <h3>Carte en dégradé</h3>
      <p>Pour les moments clés : accueil, QR code, tout est fait.</p>
    </div>
    <div class="ligne">
      <span class="etiquette">Étiquette</span>
      <span class="etiquette noire">Sur l'objet</span>
      <span class="etiquette" data-difficulte="facile">Facile</span>
      <span class="etiquette" data-difficulte="moyen">Moyen</span>
      <span class="etiquette" data-difficulte="difficile">Difficile</span>
    </div>
    <div class="total"><span>Mes points</span><b>30 pts</b></div>

    <h2>Pastilles et tâches</h2>
    <div class="ligne">
      <ui-pastille [couleur]="{ r: 0, g: 120, b: 255 }" />
      <ui-pastille [couleur]="{ r: 255, g: 140, b: 0 }" [grosse]="true" />
    </div>
    <div class="liste">
      @for (t of foyer.taches; track t.id) {
        <button class="l" ui-ligne-tache [tache]="t" [foyer]="foyer" [moiId]="2"></button>
      }
    </div>

    <h2>Répartition (camembert 3D)</h2>
    <ui-repartition [membres]="foyer.membres" [moiId]="2" />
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
    '--couleur-surface-alt-2',
    '--couleur-texte',
    '--couleur-texte-discret',
    '--couleur-bord',
    '--couleur-trait',
    '--couleur-primaire',
    '--couleur-sur-primaire',
    '--couleur-accent',
    '--degrade',
    '--couleur-succes',
    '--couleur-erreur',
    '--couleur-facile',
    '--couleur-moyen',
    '--couleur-difficile',
    '--couleur-membre-1',
    '--couleur-membre-2',
    '--couleur-membre-3',
    '--couleur-membre-4',
    '--couleur-membre-5',
    '--couleur-membre-6',
    '--couleur-membre-7',
    '--couleur-membre-8',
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
    difficulte: faite ? 'facile' : 'difficile',
    pointsGagnes: faite ? 10 : 15,
    conseils: faite ? [] : ['Racler les restes avant de lancer le lave-vaisselle.'],
    statut: faite ? 'faite' : 'a_faire',
    faitePar: faite ? 2 : null,
    faiteA: faite ? new Date().toISOString() : null,
    prochaineLe: null,
  })

  readonly foyer: Foyer = {
    id: 1,
    nom: 'Exemple',
    membres: [
      { id: 1, nom: 'Claire', role: 'gerant', points: 45, minutes: 40, nbTaches: 4 },
      { id: 2, nom: 'Léo', role: 'acteur', points: 30, minutes: 25, nbTaches: 3 },
      { id: 3, nom: 'Inès', role: 'acteur', points: 25, minutes: 15, nbTaches: 3 },
    ],
    taches: [this.tache(1, 'Vaisselle', 0, 120, 255, false), this.tache(2, 'Poubelles', 255, 140, 0, true)],
    tacheCouranteId: 1,
  }
}
