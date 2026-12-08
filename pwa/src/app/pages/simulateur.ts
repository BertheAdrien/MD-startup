import { Component, computed, signal } from '@angular/core'
import { api, messageErreur, rgb, type EtatObjet, type Foyer } from '../api'
import { rafraichir } from '../polling'

/**
 * Simulateur de l'objet : LED (comme l'objet, on interroge /objet/etat chaque seconde),
 * boutons avancer / reculer, enceinte (speechSynthesis) et lecteur NFC simulé.
 */
@Component({
  selector: 'app-simulateur',
  template: `
    <h1>Objet</h1>

    <div class="led" [class.eteinte]="etat()?.id === null" [style.background]="couleurLed()" [style.--halo]="couleurLed()"></div>
    <p class="nom-tache">{{ flash() ? 'Validée !' : (tache()?.nom ?? 'Tout est fait') }}</p>

    <div class="ligne centre">
      <button class="gros" (click)="bouton('precedent')" aria-label="Tâche précédente">◀</button>
      <button class="gros" (click)="annoncer()">🔊 Annoncer</button>
      <button class="gros" (click)="bouton('suivant')" aria-label="Tâche suivante">▶</button>
    </div>

    <h2>Lecteur NFC</h2>
    @if (tache()) {
      <p class="discret">Qui pose son badge pour valider « {{ tache()!.nom }} » ?</p>
      <div class="ligne centre">
        @for (m of foyer()?.membres ?? []; track m.id) {
          <button class="secondaire" (click)="scanNfc(m.id)">📶 {{ m.nom }}</button>
        }
      </div>
    } @else {
      <p class="discret">Aucune tâche à valider.</p>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class Simulateur {
  etat = signal<EtatObjet | null>(null)
  foyer = signal<Foyer | null>(null)
  flash = signal(false)
  erreur = signal('')

  tache = computed(() => this.foyer()?.taches.find((t) => t.id === this.etat()?.id))
  couleurLed = computed(() => {
    if (this.flash()) return 'rgb(0, 255, 0)'
    const e = this.etat()
    return e && e.id !== null ? rgb(e) : 'rgb(40, 40, 40)'
  })

  private dernierV: number | null = null

  constructor() {
    rafraichir(() => this.charger(), 1000)
  }

  async charger() {
    try {
      const [etat, foyer] = await Promise.all([api.etatObjet(), api.foyer()])
      this.majEtat(etat)
      this.foyer.set(foyer)
      this.erreur.set('')
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }

  /** Comme le vrai objet : si le compteur de validations `v` augmente, flash vert. */
  private majEtat(etat: EtatObjet) {
    if (this.dernierV !== null && etat.v > this.dernierV) {
      this.flash.set(true)
      setTimeout(() => this.flash.set(false), 1200)
    }
    this.dernierV = etat.v
    this.etat.set(etat)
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
    if (!t) return
    try {
      await api.valider(t.id, membreId)
      await this.charger()
    } catch (e) {
      this.erreur.set(messageErreur(e))
    }
  }
}
