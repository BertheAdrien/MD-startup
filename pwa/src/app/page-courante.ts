import { signal } from '@angular/core'

/** Titre et page de retour de la page affichée (fournis par <ui-entete>), lus par l'en-tête fixe de l'appli. */
export const pageCourante = signal<{ titre: string; retour: string | null }>({ titre: '', retour: null })
