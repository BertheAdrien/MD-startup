import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core'
import { api, messageErreur, rgb, type EtatObjet, type Foyer } from '../api'
import { SceneObjet } from '../objet3d/scene-objet'
import { rafraichir } from '../polling'
import { ErreurApi } from '../api'
import { enregistrerJeton, jeton } from '../session'
import { debloquerSon, sonValidation } from '../son'
import { Router, RouterLink } from '@angular/router'

/**
 * Simulateur de l'objet : rendu 3D (comme l'objet, on interroge /objet/etat chaque seconde),
 * boutons avancer / reculer / annoncer, cartes NFC des membres à poser sur le lecteur.
 * Les commandes classiques restent disponibles en dessous, en secours.
 */
@Component({
  selector: 'app-simulateur',
  imports: [RouterLink],
  template: `
    @if (foyer(); as f) {
      <p class="discret centre-texte">Objet du foyer <strong>{{ f.nom }}</strong> · <a routerLink="/app">retour</a></p>
    }
    @if (sans3d()) {
      <div class="led" [class.eteinte]="!etat()" [style.background]="couleurLed()" [style.--halo]="couleurLed()"></div>
    } @else {
      <div class="scene3d" #scene></div>
    }
    <p class="nom-tache">{{ flash() ? 'Validée !' : (tache()?.nom ?? 'Tout est fait') }}</p>
    @if (!sans3d()) {
      <p class="discret centre-texte">
        Fais tourner l'objet au doigt. Touche ses boutons ◀ 🔊 ▶, ou une carte pour la poser sur le lecteur NFC.
      </p>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }

    <details class="secours" [open]="sans3d()">
      <summary>Commandes sans 3D</summary>
      <div class="ligne centre">
        <button class="gros" (click)="bouton('precedent')" aria-label="Tâche précédente">◀</button>
        <button class="gros" (click)="annoncer()">🔊 Annoncer</button>
        <button class="gros" (click)="bouton('suivant')" aria-label="Tâche suivante">▶</button>
      </div>
      @if (tache()) {
        <p class="discret">Badge NFC pour valider « {{ tache()!.nom }} » :</p>
        <div class="ligne centre">
          @for (m of foyer()?.membres ?? []; track m.id) {
            <button class="secondaire" (click)="scanNfc(m.id)">📶 {{ m.nom }}</button>
          }
        </div>
      }
    </details>
  `,
})
export class Simulateur {
  etat = signal<EtatObjet | null>(null)
  foyer = signal<Foyer | null>(null)
  flash = signal(false)
  erreur = signal('')
  sans3d = signal(false)

  tache = computed(() => this.foyer()?.taches.find((t) => t.id === this.etat()?.id))
  couleurLed = computed(() => {
    if (this.flash()) return 'rgb(0, 255, 0)'
    const e = this.etat()
    return e ? rgb(e) : 'var(--couleur-led-eteinte)' // tout est fait : le backend renvoie du blanc
  })

  private conteneur = viewChild<ElementRef<HTMLDivElement>>('scene')
  private scene3d: SceneObjet | null = null
  private dernierV: number | null = null

  constructor() {
    afterNextRender(() => {
      const el = this.conteneur()?.nativeElement
      if (!el) return
      try {
        this.scene3d = new SceneObjet(el, {
          precedent: () => this.bouton('precedent'),
          suivant: () => this.bouton('suivant'),
          annoncer: () => this.annoncer(),
          scanner: (membreId) => this.scanNfc(membreId),
        })
        this.majScene()
      } catch (e) {
        console.error('3D indisponible', e)
        this.sans3d.set(true)
      }
    })
    inject(DestroyRef).onDestroy(() => this.scene3d?.detruire())
    debloquerSon()
    rafraichir(() => this.charger(), 1000)
  }

  private router = inject(Router)

  async charger() {
    if (!jeton()) {
      this.router.navigate(['/app'])
      return
    }
    try {
      const [etat, foyer] = await Promise.all([api.etatObjet(), api.foyer()])
      this.foyer.set(foyer)
      this.majEtat(etat)
      this.erreur.set('')
    } catch (e) {
      if (e instanceof ErreurApi && e.status === 401) {
        enregistrerJeton(null)
        this.router.navigate(['/app'], { queryParams: { perdu: 1 } })
      } else this.erreur.set(messageErreur(e))
    }
  }

  /** Comme le vrai objet : si le compteur de validations `v` augmente, flash vert et carillon. */
  private majEtat(etat: EtatObjet) {
    if (this.dernierV !== null && etat.v > this.dernierV) {
      this.flash.set(true)
      this.scene3d?.flash()
      sonValidation()
      setTimeout(() => this.flash.set(false), 1200)
    }
    this.dernierV = etat.v
    this.etat.set(etat)
    this.majScene()
  }

  private majScene() {
    const e = this.etat()
    this.scene3d?.couleur(e) // tout est fait : blanc (envoyé par le backend)
    const f = this.foyer()
    if (f) this.scene3d?.membres(f.membres)
  }

  async bouton(sens: 'suivant' | 'precedent') {
    try {
      this.majEtat(await (sens === 'suivant' ? api.suivant() : api.precedent()))
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }

  async annoncer() {
    try {
      const { texte } = await api.annonce()
      if (!('speechSynthesis' in window)) {
        this.erreur.set(`Synthèse vocale indisponible : « ${texte} »`)
        return
      }
      const phrase = new SpeechSynthesisUtterance(texte)
      phrase.lang = 'fr-FR'
      speechSynthesis.cancel()
      speechSynthesis.speak(phrase)
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }

  async scanNfc(membreId: number) {
    const t = this.tache()
    if (!t) {
      this.erreur.set('Aucune tâche à valider')
      return
    }
    try {
      await api.valider(t.id, membreId)
      await this.charger()
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }
}
