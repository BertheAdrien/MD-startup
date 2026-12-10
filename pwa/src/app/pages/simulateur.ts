import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core'
import { api, messageErreur, rgb, type EtatObjet, type Foyer } from '../api'
import { SceneObjet } from '../objet3d/scene-objet'
import { rafraichir } from '../polling'
import { ErreurApi } from '../api'
import { enregistrerJeton, jeton } from '../session'
import { debloquerSon, sonValidation } from '../son'
import { Router } from '@angular/router'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'

/**
 * Simulateur de l'objet : rendu 3D (comme l'objet, on interroge /objet/etat chaque seconde),
 * boutons avancer / reculer / annoncer, cartes NFC des membres à poser sur le lecteur.
 * Les mêmes commandes sont aussi en dessous, comme dans la maquette (masquées dans la page démo).
 */
@Component({
  selector: 'app-simulateur',
  imports: [Entete, Icone],
  template: `
    <div class="hors-demo">
      <ui-entete titre="L’objet" [sous]="foyer() ? 'Objet du foyer ' + foyer()!.nom : 'Simulateur des boutons et du lecteur'" retour="/app/taches" [etiquette]="'Simulateur'" />
      <div class="label" role="heading" aria-level="2">
        <span>Lumière</span>
        <span>{{ position() }}</span>
      </div>
    </div>

    @if (sans3d()) {
      <div class="led" [style.background]="couleurLed()" [style.--halo]="couleurLed()"></div>
    } @else {
      <div class="scene3d" #scene></div>
    }
    <p class="nom-tache">{{ flash() ? 'Validée !' : (tache()?.nom ?? 'Tout est fait !') }}</p>
    @if (!sans3d()) {
      <p class="note centre">Fais tourner l'objet au doigt. Touche ses boutons ◀ 🔊 ▶ sur le dessus, ou une carte pour la passer devant le lecteur.</p>
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
    }

    <div class="hors-demo">
      <div class="label" role="heading" aria-level="2"><span>Boutons de l'objet</span></div>
      <div class="liste">
        <button class="l" (click)="bouton('precedent')">
          <span class="rond"><ui-icone nom="prec" [taille]="17" /></span>
          <span class="tx"><b>Tâche précédente</b></span>
        </button>
        <button class="l" (click)="bouton('suivant')">
          <span class="rond"><ui-icone nom="suiv" [taille]="17" /></span>
          <span class="tx"><b>Tâche suivante</b><small>Passe à la tâche suivante de la boucle</small></span>
        </button>
        <button class="l" (click)="annoncer()">
          <span class="rond"><ui-icone nom="hp" [taille]="17" /></span>
          <span class="tx"><b>Annoncer</b><small>Lit la tâche à voix haute</small></span>
        </button>
      </div>

      <div class="carte-d carte-nfc">
        <div class="tete">
          <span class="rond"><ui-icone nom="carte" [taille]="18" /></span>
          <span class="etiquette">Passer sa carte</span>
        </div>
        <h3>{{ tache() ? 'Qui a fait « ' + tache()!.nom + ' » ?' : 'Plus rien à valider' }}</h3>
        <p>Simule la carte passée devant le lecteur de l'objet.</p>
        <div class="membres">
          @for (m of foyer()?.membres ?? []; track m.id) {
            <button (click)="scanNfc(m.id)" [disabled]="!tache()">
              <span class="avatar" [class.gerant]="m.role === 'gerant'">{{ m.nom[0] }}</span>{{ m.nom }}
            </button>
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    .centre {
      justify-content: center;
      text-align: center;
    }
    .carte-nfc {
      margin-top: var(--espace-4);
    }
  `,
})
export class Simulateur {
  etat = signal<EtatObjet | null>(null)
  foyer = signal<Foyer | null>(null)
  flash = signal(false)
  erreur = signal('')
  sans3d = signal(false)

  /** « Tâche 2 sur 4 » : place de la tâche courante dans la boucle (tâches à faire, triées par id). */
  position = computed(() => {
    const boucle = (this.foyer()?.taches ?? []).filter((t) => t.statut === 'a_faire')
    const i = boucle.findIndex((t) => t.id === this.etat()?.id)
    return i < 0 ? 'Tout est fait' : `Tâche ${i + 1} sur ${boucle.length}`
  })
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
    if (!f) return
    this.scene3d?.membres(f.membres)
    // Jauge de l'objet : 6 points verts, proportionnels aux tâches faites (tous allumés quand tout est fait)
    const faites = f.taches.filter((t) => t.statut === 'faite').length
    this.scene3d?.jauge(f.taches.length ? (6 * faites) / f.taches.length : 0)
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
