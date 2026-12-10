import { DestroyRef, inject } from '@angular/core'

/**
 * Appelle `fn` tout de suite puis toutes les `ms` millisecondes, jusqu'à la destruction du composant.
 * Éco-conception : rien n'est demandé au serveur quand l'appli est en arrière-plan (écran éteint, autre appli) ;
 * au retour au premier plan, les données sont rechargées tout de suite.
 */
export function rafraichir(fn: () => void, ms: number) {
  let minuteur: ReturnType<typeof setInterval> | undefined
  const demarrer = () => {
    fn()
    minuteur = setInterval(fn, ms)
  }
  const arreter = () => clearInterval(minuteur)
  const surVisibilite = () => (document.hidden ? arreter() : (arreter(), demarrer()))

  if (document.hidden) fn() // première donnée quand même, puis attente du premier plan
  else demarrer()
  document.addEventListener('visibilitychange', surVisibilite)
  inject(DestroyRef).onDestroy(() => {
    arreter()
    document.removeEventListener('visibilitychange', surVisibilite)
  })
}
