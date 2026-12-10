import { Component, computed, effect, inject, signal } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { api, depuisHex, heure, messageErreur, nomMembre, versHex, type Tache, type TachePredefinie } from '../api'
import { libelleDifficulte } from '../difficultes'
import { PALETTE } from '../couleurs'
import { suivreFoyer } from '../foyer-courant'
import { Entete } from '../ui/entete'
import { Icone } from '../ui/icone'
import { Pastille } from '../ui/pastille'
import {
  ReglagesTacheForm,
  formDepuisPredefinie,
  formDepuisTache,
  formValide,
  versReglages,
  type FormTache,
} from '../ui/reglages-tache'

/**
 * Gérant : ajouter une tâche (/app/gerant/nouvelle) ou ouvrir une tâche du foyer (/app/gerant/taches/:id).
 * Une tâche ouverte : qui l'a faite (ou la remettre à faire), ses réglages, ses conseils, la retirer.
 */
@Component({
  selector: 'app-tache-edition',
  imports: [RouterLink, Entete, Icone, Pastille, ReglagesTacheForm],
  styles: `
    .changer {
      min-height: auto;
      padding: 0;
    }
    .coche {
      background: var(--couleur-accent);
      color: var(--couleur-sur-accent);
    }
  `,
  template: `
    @if (!id) {
      <ui-entete titre="Nouvelle tâche" sous="Choisie dans la liste des tâches courantes" retour="/app/gerant" />
      @if (predefinies().length > 0 && disponibles().length === 0) {
        <p class="discret">Toutes les tâches de base sont déjà dans le foyer.</p>
      } @else {
        <div class="label" role="heading" aria-level="2"><span>Tâche</span>@if (choix()) { <button class="lien changer" (click)="choisir('')">Changer</button> }</div>
        <div class="liste" role="radiogroup" aria-label="Tâche">
          @for (p of disponibles(); track p.id) {
            @if (!choix() || choix() === p.id) {
              <button class="l" role="radio" [attr.aria-checked]="choix() === p.id" (click)="choisir(p.id)">
                <ui-pastille [couleur]="choix() === p.id && form() ? depuisHex(form()!.couleur) : p.couleurSuggeree" />
                <span class="tx"><b>{{ p.nom }}</b><small>{{ libelleDifficulte(p.difficulteSuggeree) }} · {{ p.pointsSuggeres }} pts de base</small></span>
                @if (choix() === p.id) {
                  <span class="rond coche"><ui-icone nom="check" [taille]="16" [trait]="2.4" /></span>
                } @else {
                  <span class="chev"><ui-icone nom="plus" [taille]="14" /></span>
                }
              </button>
            }
          }
        </div>
        @if (form(); as f) {
          <ui-reglages-tache [form]="f" [prises]="prises()" />
          <div class="pile">
            <button class="large" (click)="ajouter()" [disabled]="envoi() || !formValide(f, prises())">Ajouter la tâche</button>
          </div>
        }
      }
    } @else if (tache(); as t) {
      <ui-entete [titre]="t.nom" sous="Modifier la tâche" retour="/app/gerant">
        <span class="etiquette"><ui-pastille [couleur]="t.couleur" /> {{ nomCouleur(t) }}</span>
        <span class="etiquette">{{ libelleDifficulte(t.difficulte) }} · {{ t.pointsGagnes }} pts</span>
      </ui-entete>

      <div class="label" role="heading" aria-level="2"><span>Aujourd'hui</span><span>{{ t.statut === 'faite' ? 'Faite' : 'À faire' }}</span></div>
      @if (t.statut === 'faite') {
        <div class="bloc">
          <div class="l">
            <span class="rond"><ui-icone nom="check" [taille]="18" /></span>
            <span class="tx"><b>Faite par {{ nomMembre(foyer()!, t.faitePar) }}</b><small>à {{ heure(t.faiteA) }}</small></span>
          </div>
        </div>
        <div class="pile">
          <button class="secondaire large" (click)="remettre(t)" [disabled]="envoi()">Remettre à faire</button>
        </div>
      } @else {
        <div class="carte-d">
          <div class="tete">
            <span class="rond"><ui-icone nom="carte" [taille]="18" /></span>
            <span class="etiquette">Valider</span>
          </div>
          <h3>Qui a fait « {{ t.nom }} » ?</h3>
          <p>Si quelqu'un l'a faite sans passer sa carte sur l'objet.</p>
          <div class="membres">
            @for (m of foyer()!.membres; track m.id) {
              <button (click)="valider(t, m.id)" [disabled]="envoi()">
                <span class="avatar" [class.gerant]="m.role === 'gerant'">{{ m.nom[0] }}</span>{{ m.id === moi()?.id ? 'Moi' : m.nom }}
              </button>
            }
          </div>
        </div>
      }

      @if (form(); as f) {
        <ui-reglages-tache [form]="f" [prises]="prises()" />
        <div class="pile">
          <button class="large" (click)="enregistrer()" [disabled]="envoi() || !formValide(f, prises())">Enregistrer</button>
          <a class="bouton secondaire large" [routerLink]="['/app/taches', t.id]"><ui-icone nom="qr" [taille]="18" /> Conseils et QR code à coller</a>
          <button class="lien" (click)="supprimer(t)" [disabled]="envoi()">Retirer la tâche du foyer</button>
        </div>
      }
    } @else if (foyer() && !erreur()) {
      <ui-entete titre="Tâche introuvable" retour="/app/gerant" />
      <p class="discret">Cette tâche n'existe plus dans le foyer.</p>
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur" role="alert">{{ erreur() }}</p>
    }
  `,
})
export class TacheEdition {
  private router = inject(Router)
  readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id')) || null
  readonly formValide = formValide
  readonly depuisHex = depuisHex
  readonly heure = heure
  readonly nomMembre = nomMembre
  readonly libelleDifficulte = libelleDifficulte

  private suivi = suivreFoyer(5000)
  foyer = this.suivi.foyer
  moi = this.suivi.moi
  erreur = this.suivi.erreur
  envoi = signal(false)

  predefinies = signal<TachePredefinie[]>([])
  choix = signal<string | null>(null)
  /** Formulaire en cours : créé une fois (le rechargement du foyer ne l'écrase pas). */
  form = signal<FormTache | null>(null)

  tache = computed(() => this.foyer()?.taches.find((t) => t.id === this.id))
  disponibles = computed(() => {
    const deja = new Set(this.foyer()?.taches.map((t) => t.predefinieId))
    return this.predefinies().filter((p) => !deja.has(p.id))
  })
  /** Couleurs déjà prises par les autres tâches du foyer. */
  prises = computed(() => (this.foyer()?.taches ?? []).filter((t) => t.id !== this.id).map((t) => versHex(t.couleur)))

  constructor() {
    if (!this.id) api.tachesPredefinies().then((p) => this.predefinies.set(p)).catch((e) => this.erreur.set(messageErreur(e)))
    effect(() => {
      const t = this.tache()
      if (t && !this.form()) this.form.set(formDepuisTache(t))
    })
  }

  nomCouleur(t: Tache) {
    return PALETTE.find((c) => versHex(c.couleur) === versHex(t.couleur))?.nom ?? ''
  }

  choisir(id: string) {
    const p = this.predefinies().find((x) => x.id === id)
    this.choix.set(p?.id ?? null)
    this.form.set(p ? formDepuisPredefinie(p, this.prises()) : null)
  }

  async ajouter() {
    const id = this.choix()
    const f = this.form()
    if (!id || !f) return
    if ((await this.action(() => api.ajouterTache(id, versReglages(f)))) !== undefined) this.router.navigate(['/app/gerant'])
  }

  async enregistrer() {
    const f = this.form()
    if (!f || !this.id) return
    if ((await this.action(() => api.modifierTache(this.id!, versReglages(f)))) !== undefined) this.router.navigate(['/app/gerant'])
  }

  valider(t: Tache, membreId: number) {
    this.action(() => api.valider(t.id, membreId))
  }

  remettre(t: Tache) {
    this.action(() => api.remettre(t.id))
  }

  async supprimer(t: Tache) {
    if (!confirm(`Retirer « ${t.nom} » du foyer ?`)) return
    if ((await this.action(() => api.supprimer(t.id))) !== undefined) this.router.navigate(['/app/gerant'])
  }

  /** Lance un appel puis recharge le foyer. Renvoie le résultat, ou undefined en cas d'erreur (affichée). */
  private async action<T>(fn: () => Promise<T>): Promise<T | undefined> {
    this.envoi.set(true)
    try {
      const r = await fn()
      await this.suivi.charger()
      return r
    } catch (e) {
      this.erreur.set(messageErreur(e))
      return undefined
    } finally {
      this.envoi.set(false)
    }
  }
}
