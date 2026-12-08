import { DestroyRef, inject } from '@angular/core'

/** Appelle `fn` tout de suite puis toutes les `ms` millisecondes, jusqu'à la destruction du composant. */
export function rafraichir(fn: () => void, ms: number) {
  fn()
  const minuteur = setInterval(fn, ms)
  inject(DestroyRef).onDestroy(() => clearInterval(minuteur))
}
