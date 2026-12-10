// Thème clair / sombre. « auto » = celui du téléphone. Le choix est mémorisé dans le navigateur.
// Les couleurs elles-mêmes sont dans theme.css (light-dark) : ici on ne fait que poser <html data-theme="…">.
import { computed, signal } from '@angular/core'

export type Theme = 'auto' | 'clair' | 'sombre'
const CLE = 'theme'

function lire(): Theme {
  try {
    const t = localStorage.getItem(CLE)
    return t === 'clair' || t === 'sombre' ? t : 'auto'
  } catch {
    return 'auto'
  }
}

export const theme = signal<Theme>(lire())

function appliquer(t: Theme) {
  if (t === 'auto') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', t)
}
appliquer(theme())

export function choisirTheme(t: Theme) {
  theme.set(t)
  appliquer(t)
  try {
    if (t === 'auto') localStorage.removeItem(CLE)
    else localStorage.setItem(CLE, t)
  } catch {
    // stockage indisponible : le choix vaut pour cette visite
  }
}

/** Réglage clair / sombre du téléphone, suivi s'il change pendant l'utilisation. */
const requeteSombre = matchMedia('(prefers-color-scheme: dark)')
const telephoneSombre = signal(requeteSombre.matches)
requeteSombre.addEventListener('change', (e) => telephoneSombre.set(e.matches))

/** Le thème réellement affiché (auto résolu avec le réglage du téléphone). */
export const estSombre = computed(() => theme() === 'sombre' || (theme() === 'auto' && telephoneSombre()))
