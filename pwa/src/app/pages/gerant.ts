import { Component, computed, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterLink } from '@angular/router'
import { api, duree, messageErreur, versHex, type Membre, type Role, type Tache, type TachePredefinie } from '../api'
import { suivreFoyer } from '../foyer-courant'
import { Deconnexion } from '../ui/deconnexion'
import { Invitation } from '../ui/invitation'
import { LigneTache } from '../ui/ligne-tache'
import {
  ReglagesTacheForm,
  formDepuisPredefinie,
  formDepuisTache,
  formValide,
  versReglages,
  type FormTache,
} from '../ui/reglages-tache'

@Component({
  selector: 'app-gerant',
  imports: [FormsModule, RouterLink, LigneTache, ReglagesTacheForm, Invitation, Deconnexion],
  template: `
    @if (foyer(); as f) {
      @if (moi()?.role !== 'gerant') {
        <p>Cet écran est réservé au gérant du foyer.</p>
        <a class="bouton" routerLink="/app/taches">Voir les tâches</a>
      } @else {
        <h1>{{ f.nom }}</h1>
        <p class="discret">Bonjour {{ moi()!.nom }} · gérant</p>
        @if (tempsGagne() > 0) {
          <p class="carte">⏱️ Grâce au foyer, tu as gagné <strong>{{ duree(tempsGagne()) }}</strong>.</p>
        }

        <div class="ligne">
          <a class="bouton secondaire large" routerLink="/app/objet">Voir l'objet</a>
          <a class="bouton secondaire large" routerLink="/app/taches">Ma page</a>
        </div>

        <h2>Tâches ({{ restantes() }} à faire)</h2>
        <ul class="taches">
          @for (t of f.taches; track t.id) {
            <li ui-ligne-tache [tache]="t" [foyer]="f" [moiId]="moi()!.id">
              <div class="actions">
                @if (t.statut === 'faite') {
                  <button class="secondaire petit" (click)="remettre(t.id)">Remettre à faire</button>
                } @else {
                  <button class="secondaire petit" (click)="basculerValidation(t.id)">
                    {{ validation() === t.id ? 'Annuler' : 'Valider…' }}
                  </button>
                }
                <button class="lien petit" (click)="modifier(t)">Modifier</button>
              </div>
            </li>
            @if (validation() === t.id) {
              <li class="edition">
                <p class="discret">Qui a fait « {{ t.nom }} » ?</p>
                <div class="ligne">
                  @for (m of f.membres; track m.id) {
                    <button class="secondaire petit" (click)="valider(t.id, m.id)">
                      {{ m.id === moi()!.id ? m.nom + ' (moi)' : m.nom }}
                    </button>
                  }
                </div>
              </li>
            }
            @if (edition()?.id === t.id) {
              <li class="edition">
                <ui-reglages-tache [form]="edition()!.form" [prises]="prisesSauf(t.id)" />
                <div class="ligne">
                  <button (click)="enregistrer()" [disabled]="!formValide(edition()!.form, prisesSauf(t.id))">Enregistrer</button>
                  <button class="secondaire" (click)="edition.set(null)">Annuler</button>
                  <button class="lien" (click)="supprimer(t)">Retirer la tâche</button>
                </div>
              </li>
            }
          } @empty {
            <li class="discret">Aucune tâche : ajoute-en une ci-dessous.</li>
          }
        </ul>

        <h2>Ajouter une tâche</h2>
        @if (disponibles().length === 0) {
          <p class="discret">Toutes les tâches de base sont déjà dans le foyer.</p>
        } @else {
          <label>
            Tâche
            <select [ngModel]="choix()?.id ?? ''" (ngModelChange)="choisir($event)">
              <option value="">Choisir…</option>
              @for (p of disponibles(); track p.id) {
                <option [value]="p.id">{{ p.nom }}</option>
              }
            </select>
          </label>
          @if (choix(); as c) {
            <ui-reglages-tache [form]="c.form" [prises]="prisesSauf(null)" />
            <button (click)="ajouter()" [disabled]="!formValide(c.form, prisesSauf(null))">Ajouter</button>
          }
        }

        <h2>Membres</h2>
        <ul class="taches">
          @for (m of f.membres; track m.id) {
            <li class="membre">
              <div class="infos">
                <strong>
                  {{ m.nom }}
                  <span class="etiquette">{{ m.role === 'gerant' ? 'Gérant' : 'Acteur' }}</span>
                </strong>
                <small>{{ m.nbTaches }} tâche(s) faite(s)</small>
              </div>
              <div class="actions">
                <button class="secondaire petit" (click)="basculerQr(m.id)">
                  {{ qrOuvert() === m.id ? 'Fermer' : 'Gérer' }}
                </button>
                @if (m.id !== moi()!.id) {
                  <button class="lien petit" (click)="retirerMembre(m)">Retirer</button>
                }
              </div>
            </li>
            @if (qrOuvert() === m.id) {
              <li class="edition">
                <div class="ligne centre">
                  @if (m.role === 'acteur') {
                    <button class="secondaire petit" (click)="changerRole(m, 'gerant')">Nommer gérant</button>
                  } @else if (nbGerants() > 1) {
                    <button class="secondaire petit" (click)="changerRole(m, 'acteur')">
                      {{ m.id === moi()!.id ? 'Ne plus être gérant' : 'Retirer le rôle de gérant' }}
                    </button>
                  }
                </div>
                @if (m.id === moi()!.id) {
                  <p class="discret">Ton QR code : il te permet de retrouver ton foyer sur un autre appareil.</p>
                }
                <ui-invitation [membre]="m" />
                <div class="ligne centre">
                  <button class="lien petit" (click)="regenerer(m)">Régénérer (l'ancien QR ne marchera plus)</button>
                </div>
              </li>
            }
          }
        </ul>
        <div class="ligne">
          <input [(ngModel)]="prenom" placeholder="Prénom du nouveau membre" (keyup.enter)="ajouterMembre()" />
          <button (click)="ajouterMembre()" [disabled]="!prenom.trim()">Ajouter</button>
        </div>

        <ui-deconnexion [gerant]="true" />
      }
    } @else if (!erreur()) {
      <p class="discret">Chargement…</p>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }
  `,
})
export class Gerant {
  readonly duree = duree
  readonly formValide = formValide

  private suivi = suivreFoyer(3000)
  foyer = this.suivi.foyer
  moi = this.suivi.moi
  erreur = this.suivi.erreur
  predefinies = signal<TachePredefinie[]>([])

  restantes = computed(() => this.foyer()?.taches.filter((t) => t.statut === 'a_faire').length ?? 0)
  disponibles = computed(() => {
    const deja = new Set(this.foyer()?.taches.map((t) => t.predefinieId))
    return this.predefinies().filter((p) => !deja.has(p.id))
  })
  /** Temps gagné par le gérant = temps des tâches faites par les autres membres. */
  tempsGagne = computed(() =>
    (this.foyer()?.membres ?? []).filter((m) => m.id !== this.moi()?.id).reduce((s, m) => s + m.minutes, 0),
  )

  choix = signal<{ id: string; form: FormTache } | null>(null)
  edition = signal<{ id: number; form: FormTache } | null>(null)
  qrOuvert = signal<number | null>(null)
  /** Tâche dont le gérant choisit qui l'a faite (seul le gérant valide depuis son téléphone). */
  validation = signal<number | null>(null)
  prenom = ''

  constructor() {
    api.tachesPredefinies().then((p) => this.predefinies.set(p)).catch(() => {})
  }

  /** Couleurs déjà utilisées par les tâches du foyer (sauf la tâche `id`, en cours de modification). */
  prisesSauf(id: number | null): string[] {
    return (this.foyer()?.taches ?? []).filter((t) => t.id !== id).map((t) => versHex(t.couleur))
  }

  choisir(id: string) {
    const p = this.predefinies().find((x) => x.id === id)
    this.choix.set(p ? { id: p.id, form: formDepuisPredefinie(p, this.prisesSauf(null)) } : null)
  }

  async ajouter() {
    const c = this.choix()!
    if ((await this.action(() => api.ajouterTache(c.id, versReglages(c.form)))) !== undefined) this.choix.set(null)
  }

  modifier(t: Tache) {
    this.edition.set(this.edition()?.id === t.id ? null : { id: t.id, form: formDepuisTache(t) })
  }

  async enregistrer() {
    const e = this.edition()!
    if ((await this.action(() => api.modifierTache(e.id, versReglages(e.form)))) !== undefined) this.edition.set(null)
  }

  basculerValidation(tacheId: number) {
    this.validation.set(this.validation() === tacheId ? null : tacheId)
  }

  async valider(tacheId: number, membreId: number) {
    if ((await this.action(() => api.valider(tacheId, membreId))) !== undefined) this.validation.set(null)
  }

  remettre(tacheId: number) {
    this.action(() => api.remettre(tacheId))
  }

  async supprimer(t: Tache) {
    if (!confirm(`Retirer « ${t.nom} » du foyer ?`)) return
    if ((await this.action(() => api.supprimer(t.id))) !== undefined) this.edition.set(null)
  }

  basculerQr(id: number) {
    this.qrOuvert.set(this.qrOuvert() === id ? null : id)
  }

  async ajouterMembre() {
    const nouveau = await this.action(() => api.ajouterMembre(this.prenom))
    if (nouveau) {
      this.prenom = ''
      this.qrOuvert.set(nouveau.id) // on affiche tout de suite son QR code
    }
  }

  nbGerants = computed(() => this.foyer()?.membres.filter((m) => m.role === 'gerant').length ?? 0)

  changerRole(m: Membre, role: Role) {
    const message =
      role === 'gerant'
        ? `Nommer ${m.nom} gérant ? Il pourra gérer les tâches et les membres du foyer.`
        : m.id === this.moi()?.id
          ? "Ne plus être gérant ? Tu n'auras plus accès à cet écran."
          : `Retirer le rôle de gérant à ${m.nom} ?`
    if (confirm(message)) this.action(() => api.changerRole(m.id, role))
  }

  regenerer(m: Membre) {
    if (confirm(`Nouveau QR code pour ${m.nom} ? L'ancien ne fonctionnera plus.`)) this.action(() => api.regenerer(m.id))
  }

  retirerMembre(m: Membre) {
    if (confirm(`Retirer ${m.nom} du foyer ?`)) this.action(() => api.supprimerMembre(m.id))
  }

  /** Lance un appel puis recharge le foyer. Renvoie le résultat, ou undefined en cas d'erreur (affichée). */
  private async action<T>(fn: () => Promise<T>): Promise<T | undefined> {
    try {
      const r = await fn()
      await this.suivi.charger()
      return r
    } catch (e) {
      this.erreur.set(messageErreur(e))
      return undefined
    }
  }
}
