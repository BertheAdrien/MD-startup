import { Component, input } from '@angular/core'

/** Icônes au trait de la maquette (24 × 24, couleur du texte). Décoratives : le texte ou l'aria-label du parent les décrit. */
export type NomIcone =
  | 'retour' | 'maison' | 'taches' | 'stats' | 'reglages' | 'plus' | 'croix' | 'chev' | 'bas' | 'qr' | 'partage'
  | 'bouclier' | 'check' | 'gens' | 'horloge' | 'hp' | 'suiv' | 'prec' | 'carte' | 'liste' | 'ajoutp' | 'ampoule'

@Component({
  selector: 'ui-icone',
  host: { style: 'display: contents' },
  template: `
    <svg [attr.width]="taille()" [attr.height]="taille()" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      [attr.stroke-width]="trait()" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      @switch (nom()) {
        @case ('retour') { <path d="M15 6l-6 6 6 6" /> }
        @case ('maison') { <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" /> }
        @case ('taches') { <path d="M4 7l1.5 1.5L8 6M4 13l1.5 1.5L8 12M4 19l1.5 1.5L8 18M11 7h9M11 13h9M11 19h9" /> }
        @case ('stats') { <path d="M12 3v9h9" /><circle cx="12" cy="12" r="9" /> }
        @case ('reglages') {
          <!-- engrenage (Lucide, licence ISC) -->
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        }
        @case ('plus') { <path d="M12 5v14M5 12h14" /> }
        @case ('croix') { <path d="M6 6l12 12M18 6L6 18" /> }
        @case ('chev') { <path d="M10 6l6 6-6 6" /> }
        @case ('bas') { <path d="M6 10l6 6 6-6" /> }
        @case ('qr') { <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2" /> }
        @case ('partage') { <path d="M12 3v12M7 8l5-5 5 5M5 13v6h14v-6" /> }
        @case ('bouclier') { <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /> }
        @case ('check') { <path d="M5 12l5 5 9-10" /> }
        @case ('gens') { <circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6" /> }
        @case ('horloge') { <circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /> }
        @case ('hp') { <path d="M4 10v4h4l5 4V6L8 10z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> }
        @case ('suiv') { <path d="M5 6l6 6-6 6M12 6l6 6-6 6" /> }
        @case ('prec') { <path d="M19 6l-6 6 6 6M12 6l-6 6 6 6" /> }
        @case ('carte') { <rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /> }
        @case ('liste') { <path d="M5 7h14M5 12h14M5 17h9" /> }
        @case ('ajoutp') { <circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M19 8v6M16 11h6" /> }
        @case ('ampoule') { <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /> }
      }
    </svg>
  `,
})
export class Icone {
  nom = input.required<NomIcone>()
  taille = input(20)
  trait = input(1.8)
}
