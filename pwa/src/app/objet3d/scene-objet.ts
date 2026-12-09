// Rendu 3D de l'objet (Three.js), d'après le croquis : un bloc en haut, la bande lumineuse au milieu, un socle.
// Ambiance : une table en bois, le soir. La lumière de l'objet est la vraie source de la scène : elle teinte la table,
// respire doucement, et l'objet sautille de joie quand une tâche est validée (anneau vert sur la table).
// Dessus : boutons ◀ 🔊 ▶ et lecteur NFC. Sur la table : une carte NFC par membre, et une tasse de thé qui fume.
// Aucune logique métier ici : la scène affiche une couleur et remonte les clics via `actions`.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

export type ActionsObjet = {
  precedent: () => void
  suivant: () => void
  annoncer: () => void
  scanner: (membreId: number) => Promise<void>
}
export type CarteMembre = { id: number; nom: string; role: 'gerant' | 'acteur' }

// Dimensions (1 unité ≈ 5 cm), proportions du croquis
const HAUT = { l: 2.6, h: 1.8 }
const BANDE = { l: 1.8, h: 0.45 }
const SOCLE = { l: 2.3, h: 0.82 }
const Y_BANDE = SOCLE.h
const Y_HAUT = SOCLE.h + BANDE.h
const Y_DESSUS = Y_HAUT + HAUT.h
const NFC = new THREE.Vector3(0, Y_DESSUS, -0.45) // centre du lecteur sur le dessus

/** Lit une couleur du thème (variable CSS) ; valeur de secours si absente. */
function couleurTheme(el: HTMLElement, variable: string, secours: string): string {
  return getComputedStyle(el).getPropertyValue(variable).trim() || secours
}

const COULEUR_ETEINTE = new THREE.Color(0, 0, 0)
const VERT = new THREE.Color(0, 1, 0)
const COULEURS_CARTES = ['#2f6fed', '#e8590c', '#7b2ff7', '#0ca678', '#d6336c', '#1098ad']

type Tween = { debut: number; duree: number; maj: (t: number) => void; fin: () => void }

const DUREE_FLASH = 1200
const mouvementReduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export class SceneObjet {
  private renderer: THREE.WebGLRenderer
  private composer: EffectComposer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
  private controls: OrbitControls
  private horloge = new THREE.Clock()
  private raycaster = new THREE.Raycaster()
  private pointeur = new THREE.Vector2()
  private observateur: ResizeObserver
  private animation = 0
  private tweens: Tween[] = []

  /** Tout ce qui est posé sur la table (table comprise) : se balance doucement quand on ne touche à rien. */
  private monde = new THREE.Group()
  /** L'objet lui-même : sautille à la validation. */
  private objet = new THREE.Group()

  // LED et ses effets
  private matBande!: THREE.MeshStandardMaterial
  private lumiere!: THREE.PointLight
  private halo!: THREE.Sprite
  private flaque!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private anneau!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  private matLecteur!: THREE.MeshStandardMaterial
  private vapeur: THREE.Sprite[] = []
  private couleurActuelle = new THREE.Color(0, 0, 0)
  private couleurCible = new THREE.Color(0, 0, 0)
  private flashDebut = -Infinity
  private derniereInteraction = 0

  // Éléments cliquables
  private boutons: { mesh: THREE.Mesh; action: () => void }[] = []
  private cartes: { groupe: THREE.Group; membreId: number; repos: THREE.Vector3 }[] = []
  private cleCartes = ''
  private scanEnCours = false
  private envMap: THREE.Texture | null = null

  constructor(
    private conteneur: HTMLElement,
    private actions: ActionsObjet,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    conteneur.appendChild(this.renderer.domElement)

    this.camera.position.set(0, 4.6, 11.5)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 1.5, 0.6)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.minDistance = 5
    this.controls.maxDistance = 16
    this.controls.maxPolarAngle = Math.PI * 0.47 // pas sous le plateau
    this.controls.minAzimuthAngle = -1.2
    this.controls.maxAzimuthAngle = 1.2

    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 0.9))
    this.composer.addPass(new OutputPass())

    this.scene.add(this.monde)
    this.monde.add(this.objet)
    this.construireDecor()
    this.construireObjet()

    this.renderer.domElement.addEventListener('pointerdown', this.surPointerDown)
    this.renderer.domElement.addEventListener('pointerup', this.surPointerUp)
    this.renderer.domElement.addEventListener('pointermove', this.surPointerMove)

    this.observateur = new ResizeObserver(() => this.redimensionner())
    this.observateur.observe(conteneur)
    this.redimensionner()
    this.boucle()
  }

  // ---------- API utilisée par le composant ----------

  /** Couleur de la tâche courante, ou null = objet éteint (tout est fait). */
  couleur(c: { r: number; g: number; b: number } | null) {
    if (c) this.couleurCible.setRGB(c.r / 255, c.g / 255, c.b / 255, THREE.SRGBColorSpace)
    else this.couleurCible.copy(COULEUR_ETEINTE)
  }

  /** Flash vert de validation. */
  flash() {
    this.flashDebut = performance.now()
  }

  /** (Re)crée les cartes NFC si la liste des membres a changé. */
  membres(membres: CarteMembre[]) {
    const cle = membres.map((m) => `${m.id}:${m.nom}:${m.role}`).join('|')
    if (cle === this.cleCartes || this.scanEnCours) return
    this.cleCartes = cle
    for (const c of this.cartes) this.monde.remove(c.groupe)
    this.cartes = []

    // Une rangée de cartes devant l'objet, légèrement en éventail
    const n = membres.length
    const ecart = Math.min(1.15, 4.4 / Math.max(n, 1))
    membres.forEach((m, i) => {
      const x = (i - (n - 1) / 2) * ecart
      const repos = new THREE.Vector3(x, 0.03, 2.55)
      const groupe = this.creerCarte(m, COULEURS_CARTES[i % COULEURS_CARTES.length])
      groupe.position.copy(repos)
      groupe.rotation.y = (i - (n - 1) / 2) * -0.08
      this.monde.add(groupe)
      this.cartes.push({ groupe, membreId: m.id, repos })
    })
  }

  detruire() {
    cancelAnimationFrame(this.animation)
    this.observateur.disconnect()
    this.controls.dispose()
    this.renderer.domElement.removeEventListener('pointerdown', this.surPointerDown)
    this.renderer.domElement.removeEventListener('pointerup', this.surPointerUp)
    this.renderer.domElement.removeEventListener('pointermove', this.surPointerMove)
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose()
        for (const m of [o.material].flat()) {
          ;(m as THREE.MeshStandardMaterial).map?.dispose()
          m.dispose()
        }
      }
    })
    this.envMap?.dispose()
    this.composer.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  // ---------- construction ----------

  private construireDecor() {
    // Le soir : peu de lumière ambiante, une lampe chaude hors champ à gauche ; le fond se perd dans la pénombre
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.scene.environment = this.envMap
    this.scene.environmentIntensity = 0.12
    // Fond de scène = token --couleur-scene du thème (theme.css)
    const fond = new THREE.Color(couleurTheme(this.conteneur, '--couleur-scene', '#2a2420'))
    this.scene.background = fond
    this.scene.fog = new THREE.Fog(fond, 11, 19)
    this.scene.add(new THREE.HemisphereLight('#ffe2c2', '#1a120c', 0.3))

    const lampe = new THREE.DirectionalLight('#ffcf9a', 1.1)
    lampe.position.set(-7, 9, 5)
    lampe.castShadow = true
    lampe.shadow.mapSize.set(2048, 2048)
    for (const cote of ['left', 'bottom'] as const) lampe.shadow.camera[cote] = -8
    for (const cote of ['right', 'top'] as const) lampe.shadow.camera[cote] = 8
    lampe.shadow.bias = -0.0005
    lampe.shadow.radius = 6
    this.scene.add(lampe)

    // Table ronde en noyer huilé (ses bords se fondent dans la pénombre)
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16, 0.4, 128),
      new THREE.MeshStandardMaterial({ map: textureBois('#5a3a26', '#3a2416', 7), roughness: 0.55 }),
    )
    table.position.y = -0.2
    table.receiveShadow = true
    this.monde.add(table)

    // Flaque de lumière : la couleur de la tâche se pose sur la table
    this.flaque = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshBasicMaterial({
        map: textureRadiale([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0,
      }),
    )
    this.flaque.rotation.x = -Math.PI / 2
    this.flaque.position.y = 0.005
    this.monde.add(this.flaque)

    // Ombre de contact douce sous l'objet
    const ombre = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({
        map: textureRadiale([[0, 'rgba(0,0,0,0.6)'], [0.55, 'rgba(0,0,0,0.2)'], [1, 'rgba(0,0,0,0)']]),
        transparent: true,
        depthWrite: false,
      }),
    )
    ombre.rotation.x = -Math.PI / 2
    ombre.position.y = 0.01
    this.monde.add(ombre)

    // Anneau de validation : s'étend sur la table quand une tâche est faite
    this.anneau = new THREE.Mesh(
      new THREE.RingGeometry(1, 1.07, 96),
      new THREE.MeshBasicMaterial({
        color: VERT,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    this.anneau.rotation.x = -Math.PI / 2
    this.anneau.position.y = 0.02
    this.monde.add(this.anneau)

    // Une tasse de thé qui fume, à gauche : quelqu'un vit ici
    const faience = new THREE.MeshStandardMaterial({ color: '#e9e1d4', roughness: 0.35 })
    const profil = [
      [0, 0], [0.5, 0], [0.56, 0.06], [0.6, 0.9], [0.62, 1.0], [0.56, 1.0], [0.53, 0.12], [0, 0.12],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    const tasse = new THREE.Group()
    const corps = new THREE.Mesh(new THREE.LatheGeometry(profil, 48), faience)
    const anse = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 12, 32, Math.PI * 1.3), faience)
    anse.position.set(0.62, 0.52, 0)
    anse.rotation.z = -Math.PI * 0.65
    const the = new THREE.Mesh(
      new THREE.CircleGeometry(0.53, 32),
      new THREE.MeshStandardMaterial({ color: '#6b3a17', roughness: 0.15 }),
    )
    the.rotation.x = -Math.PI / 2
    the.position.y = 0.82
    tasse.add(corps, anse, the)
    for (const m of [corps, anse]) m.castShadow = m.receiveShadow = true
    tasse.position.set(-3.7, 0, -0.6)
    tasse.rotation.y = 0.5
    this.monde.add(tasse)

    const textureVapeur = textureRadiale([[0, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0)']])
    for (let i = 0; i < 10; i++) {
      const volute = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: textureVapeur, transparent: true, depthWrite: false, opacity: 0 }),
      )
      volute.userData['phase'] = i / 10
      volute.position.set(-3.7, 1, -0.6)
      this.vapeur.push(volute)
      this.monde.add(volute)
    }

    // Un carnet et son crayon, à droite
    const carnet = new THREE.Mesh(
      new RoundedBoxGeometry(1.5, 0.14, 2.0, 2, 0.05),
      new THREE.MeshStandardMaterial({ color: '#8c3b2e', roughness: 0.8 }),
    )
    carnet.position.set(3.9, 0.07, -0.3)
    carnet.rotation.y = -0.35
    const crayon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 1.7, 6),
      new THREE.MeshStandardMaterial({ color: '#e0b43a', roughness: 0.6 }),
    )
    crayon.rotation.set(Math.PI / 2, 0, 0.9)
    crayon.position.set(3.7, 0.2, -0.2)
    for (const m of [carnet, crayon]) m.castShadow = m.receiveShadow = true
    this.monde.add(carnet, crayon)
  }

  private construireObjet() {
    const chene = new THREE.MeshStandardMaterial({ map: textureBois('#dcbf94', '#c29c6c', 1), roughness: 0.48 })

    const bloc = (l: number, h: number, y: number, mat: THREE.Material, arrondi = 0.2) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(l, h, l, 5, arrondi), mat)
      m.position.y = y + h / 2
      m.castShadow = true
      m.receiveShadow = true
      this.objet.add(m)
      return m
    }

    bloc(SOCLE.l, SOCLE.h, 0, chene)
    bloc(HAUT.l, HAUT.h, Y_HAUT, chene, 0.24)

    // Bande lumineuse : verre dépoli laiteux, sa couleur émise suit la LED
    this.matBande = new THREE.MeshStandardMaterial({
      color: '#d9d3ca',
      roughness: 0.3,
      emissive: 0x000000,
      emissiveIntensity: 2.2,
    })
    bloc(BANDE.l, BANDE.h, Y_BANDE, this.matBande, 0.16).castShadow = false

    // Lumière au cœur de la bande : c'est elle qui éclaire la table et le dessous du bloc
    this.lumiere = new THREE.PointLight(0x000000, 0, 10, 1.6)
    this.lumiere.position.set(0, Y_BANDE + BANDE.h / 2, 0)
    this.objet.add(this.lumiere)

    // Halo autour de la bande
    this.halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textureRadiale([[0, 'rgba(255,255,255,0.7)'], [0.35, 'rgba(255,255,255,0.18)'], [1, 'rgba(255,255,255,0)']]),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    )
    this.halo.scale.set(5.5, 3.2, 1)
    this.halo.position.set(0, Y_BANDE + BANDE.h / 2, 0)
    this.objet.add(this.halo)

    // Boutons sur le dessus, côté façade
    const boutons: [number, 'precedent' | 'annoncer' | 'suivant'][] = [
      [-0.75, 'precedent'],
      [0, 'annoncer'],
      [0.75, 'suivant'],
    ]
    for (const [x, action] of boutons) {
      const dessus = new THREE.MeshStandardMaterial({ map: textureBouton(action), roughness: 0.4 })
      const cote = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.4 })
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.1, 40), [cote, dessus, cote])
      mesh.position.set(x, Y_DESSUS + 0.04, 0.72)
      mesh.rotation.y = Math.PI / 2 // oriente le dessin du dessus face à l'utilisateur
      mesh.castShadow = true
      this.objet.add(mesh)
      this.boutons.push({ mesh, action: () => this.actions[action]() })
    }

    // Lecteur NFC : zone marquée sur le dessus, qui luit doucement quand une tâche attend
    this.matLecteur = new THREE.MeshStandardMaterial({
      map: textureNfc(),
      transparent: true,
      roughness: 0.6,
      emissive: 0x000000,
      emissiveIntensity: 1,
    })
    const lecteur = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), this.matLecteur)
    lecteur.rotation.x = -Math.PI / 2
    lecteur.position.copy(NFC).add(new THREE.Vector3(0, 0.003, 0))
    this.objet.add(lecteur)
  }

  private creerCarte(m: CarteMembre, couleur: string): THREE.Group {
    const groupe = new THREE.Group()
    const face = new THREE.MeshStandardMaterial({ map: textureCarte(m, couleur), roughness: 0.85 })
    const tranche = new THREE.MeshStandardMaterial({ color: '#e9e6e0', roughness: 0.5 })
    // Format carte bancaire, posée à plat (face visible = +y)
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.03, 1.36), [
      tranche,
      tranche,
      face,
      tranche,
      tranche,
      tranche,
    ])
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData['membreId'] = m.id
    groupe.add(mesh)
    return groupe
  }

  // ---------- boucle de rendu ----------

  private boucle = () => {
    this.animation = requestAnimationFrame(this.boucle)
    const dt = Math.min(this.horloge.getDelta(), 0.1)
    const maintenant = performance.now()

    // Tweens (boutons enfoncés, trajet des cartes)
    this.tweens = this.tweens.filter((tw) => {
      const t = Math.min((maintenant - tw.debut) / tw.duree, 1)
      tw.maj(t)
      if (t === 1) tw.fin()
      return t < 1
    })

    const t = maintenant / 1000
    const calme = mouvementReduit()

    // Fondu de couleur de la LED (+ flash vert)
    const depuisFlash = maintenant - this.flashDebut
    const enFlash = depuisFlash < DUREE_FLASH
    const cible = enFlash ? VERT : this.couleurCible
    this.couleurActuelle.lerp(cible, 1 - Math.exp(-dt * 7))
    const c = this.couleurActuelle
    const allumee = Math.min(c.r + c.g + c.b, 1) // 0 = éteinte

    // Respiration lente de la lumière (comme une veilleuse vivante)
    const souffle = calme ? 1 : 0.86 + 0.14 * Math.sin(t * 1.5)
    this.matBande.emissive.copy(c)
    this.matBande.emissiveIntensity = 2.2 * souffle
    this.lumiere.color.copy(c)
    this.lumiere.intensity = allumee * 14 * souffle
    this.halo.material.color.copy(c)
    this.halo.material.opacity = allumee * 0.8 * souffle
    this.flaque.material.color.copy(c)
    this.flaque.material.opacity = allumee * 0.75 * souffle
    this.matLecteur.emissive.copy(c).multiplyScalar(allumee * (0.12 + 0.08 * Math.sin(t * 3)))

    // Validation : l'objet sautille (petit écrasement à l'atterrissage) et un anneau vert s'étend sur la table
    if (enFlash && !calme) {
      const p = depuisFlash / DUREE_FLASH
      const saut = p < 0.35 ? Math.sin((p / 0.35) * Math.PI) : 0
      const rebond = p >= 0.35 && p < 0.6 ? Math.sin(((p - 0.35) / 0.25) * Math.PI) * 0.25 : 0
      this.objet.position.y = (saut + rebond) * 0.45
      const ecrase = p >= 0.33 && p < 0.45 ? Math.sin(((p - 0.33) / 0.12) * Math.PI) * 0.07 : 0
      this.objet.scale.set(1 + ecrase, 1 - ecrase, 1 + ecrase)
      const r = 1.6 + p * 5
      this.anneau.scale.set(r, r, 1)
      this.anneau.material.opacity = (1 - p) * 0.85
    } else {
      this.objet.position.y = 0
      this.objet.scale.set(1, 1, 1)
      this.anneau.material.opacity = 0
    }

    // Vapeur du thé : des volutes montent et s'effacent
    for (const v of this.vapeur) {
      const p = (t * 0.18 + v.userData['phase']) % 1
      v.position.y = 1 + p * 1.8
      v.position.x = -3.7 + Math.sin(t * 0.9 + v.userData['phase'] * 6) * 0.12 * p
      const taille = 0.25 + p * 0.55
      v.scale.set(taille, taille, 1)
      v.material.opacity = calme ? 0 : Math.sin(p * Math.PI) * 0.07
    }

    // Quand on ne touche à rien, la scène se balance lentement pour montrer l'objet sous plusieurs angles
    const auRepos = !calme && !this.scanEnCours && maintenant - this.derniereInteraction > 4000
    const angle = auRepos ? Math.sin(t * 0.25) * 0.3 : this.monde.rotation.y
    this.monde.rotation.y += (angle - this.monde.rotation.y) * (1 - Math.exp(-dt * 1.5))

    this.controls.update()
    this.composer.render()
  }

  private redimensionner() {
    const l = this.conteneur.clientWidth
    const h = this.conteneur.clientHeight
    if (!l || !h) return
    this.renderer.setSize(l, h)
    this.composer.setSize(l, h)
    this.camera.aspect = l / h
    // Écran étroit (téléphone en portrait) : on recule pour tout voir
    this.camera.fov = l / h < 0.9 ? 40 : 32
    this.camera.updateProjectionMatrix()
  }

  // ---------- interactions ----------

  private depart = { x: 0, y: 0 }

  private surPointerDown = (e: PointerEvent) => {
    this.depart = { x: e.clientX, y: e.clientY }
    this.derniereInteraction = performance.now()
  }

  /** Un clic = pointeur relâché sans avoir bougé (sinon c'est une rotation de la caméra). */
  private surPointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - this.depart.x, e.clientY - this.depart.y) > 6) return
    const cible = this.viser(e)
    if (!cible) return

    const bouton = this.boutons.find((b) => b.mesh === cible)
    if (bouton) {
      this.enfoncer(bouton.mesh)
      bouton.action()
      return
    }
    const membreId = cible.userData['membreId']
    if (typeof membreId === 'number') this.scannerCarte(membreId)
  }

  private surPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    this.renderer.domElement.style.cursor = this.viser(e) ? 'pointer' : 'grab'
  }

  private viser(e: PointerEvent): THREE.Object3D | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointeur.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointeur, this.camera)
    const cliquables: THREE.Object3D[] = [
      ...this.boutons.map((b) => b.mesh),
      ...this.cartes.map((c) => c.groupe.children[0]),
    ]
    return this.raycaster.intersectObjects(cliquables, false)[0]?.object ?? null
  }

  private enfoncer(mesh: THREE.Object3D) {
    this.derniereInteraction = performance.now()
    const y = Y_DESSUS + 0.04
    this.tween(140, (t) => (mesh.position.y = y - 0.05 * Math.sin(t * Math.PI)))
  }

  /** Animation : la carte se lève, vient se poser sur le lecteur NFC, puis retourne à sa place. */
  private async scannerCarte(membreId: number) {
    const carte = this.cartes.find((c) => c.membreId === membreId)
    if (!carte || this.scanEnCours) return
    this.scanEnCours = true
    const g = carte.groupe
    const rotationRepos = g.rotation.y
    const auDessus = NFC.clone().add(new THREE.Vector3(0, 0.9, 0))
    const posee = NFC.clone().add(new THREE.Vector3(0, 0.03, 0))
    const leve = carte.repos.clone().add(new THREE.Vector3(0, 1.2, -0.3))

    await this.deplacer(g, leve, 350, 0)
    await this.deplacer(g, auDessus, 550, 0)
    await this.deplacer(g, posee, 300, 0)
    try {
      await this.actions.scanner(membreId)
    } finally {
      await this.pause(500)
      await this.deplacer(g, leve, 500, rotationRepos)
      await this.deplacer(g, carte.repos, 350, rotationRepos)
      this.scanEnCours = false
    }
  }

  private deplacer(objet: THREE.Object3D, vers: THREE.Vector3, duree: number, rotationY: number) {
    const de = objet.position.clone()
    const rotDe = objet.rotation.y
    return new Promise<void>((fin) =>
      this.tween(
        duree,
        (t) => {
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 // ease in-out
          objet.position.lerpVectors(de, vers, e)
          objet.rotation.y = rotDe + (rotationY - rotDe) * e
        },
        fin,
      ),
    )
  }

  private pause(ms: number) {
    return new Promise<void>((fin) => this.tween(ms, () => {}, fin))
  }

  private tween(duree: number, maj: (t: number) => void, fin: () => void = () => {}) {
    this.tweens.push({ debut: performance.now(), duree, maj, fin })
  }
}

// ---------- textures dessinées dans un canvas ----------

function canvas(l: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = l
  c.height = h
  return [c, c.getContext('2d')!]
}

function texture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function textureBouton(action: 'precedent' | 'annoncer' | 'suivant') {
  const [c, ctx] = canvas(256, 256)
  ctx.fillStyle = '#2a2622'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#f1eee8'
  ctx.strokeStyle = '#f1eee8'
  ctx.lineWidth = 14
  ctx.lineCap = 'round'
  // Le dessus du cylindre est vu depuis +y avec le haut de la texture vers -z (l'arrière de l'objet)
  if (action === 'precedent' || action === 'suivant') {
    const s = action === 'suivant' ? 1 : -1
    ctx.beginPath()
    ctx.moveTo(128 + s * 52, 128)
    ctx.lineTo(128 - s * 36, 72)
    ctx.lineTo(128 - s * 36, 184)
    ctx.closePath()
    ctx.fill()
  } else {
    // Haut-parleur + ondes
    ctx.fillRect(66, 104, 34, 48)
    ctx.beginPath()
    ctx.moveTo(100, 104)
    ctx.lineTo(140, 72)
    ctx.lineTo(140, 184)
    ctx.lineTo(100, 152)
    ctx.closePath()
    ctx.fill()
    for (const r of [30, 56]) {
      ctx.beginPath()
      ctx.arc(146, 128, r, -Math.PI / 4, Math.PI / 4)
      ctx.stroke()
    }
  }
  return texture(c)
}

function textureNfc() {
  const [c, ctx] = canvas(256, 256)
  ctx.strokeStyle = 'rgba(70, 42, 22, 0.6)'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(128, 128, 120, 0, Math.PI * 2)
  ctx.stroke()
  // Ondes « sans contact »
  ctx.lineWidth = 10
  ctx.lineCap = 'round'
  for (const r of [22, 46, 70]) {
    ctx.beginPath()
    ctx.arc(96, 128, r, -Math.PI / 3.2, Math.PI / 3.2)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(70, 42, 22, 0.6)'
  ctx.font = 'bold 34px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('NFC', 128, 222)
  return texture(c)
}

function textureCarte(m: CarteMembre, couleur: string) {
  // Ratio de la carte 0.86 × 1.36 ; le haut de la texture est vers l'arrière (-z), lisible depuis la caméra
  const [c, ctx] = canvas(344, 544)
  ctx.fillStyle = '#fbfaf7'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = couleur
  ctx.fillRect(0, 0, c.width, 200)

  // Initiale
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 120px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(m.nom.charAt(0).toUpperCase(), c.width / 2, 104)

  // Nom et rôle
  ctx.fillStyle = '#1d1d1f'
  ctx.font = 'bold 56px system-ui, sans-serif'
  ctx.fillText(m.nom.length > 9 ? m.nom.slice(0, 8) + '…' : m.nom, c.width / 2, 290)
  ctx.fillStyle = '#6b6b70'
  ctx.font = '36px system-ui, sans-serif'
  ctx.fillText(m.role === 'gerant' ? 'Gérant' : 'Acteur', c.width / 2, 350)

  // Logo sans contact
  ctx.strokeStyle = couleur
  ctx.lineWidth = 9
  ctx.lineCap = 'round'
  for (const r of [16, 34, 52]) {
    ctx.beginPath()
    ctx.arc(c.width / 2 - 30, 460, r, -Math.PI / 3.2, Math.PI / 3.2)
    ctx.stroke()
  }
  return texture(c)
}

/** Bois procédural : fond + veines ondulées. `rep` = répétitions de la texture. */
function textureBois(clair: string, fonce: string, rep: number) {
  const [c, ctx] = canvas(512, 512)
  ctx.fillStyle = clair
  ctx.fillRect(0, 0, 512, 512)
  let graine = 7
  const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647
  ctx.strokeStyle = fonce
  for (let i = 0; i < 90; i++) {
    const y0 = alea() * 512
    const amp = 2 + alea() * 6
    const freq = 0.004 + alea() * 0.012
    const phase = alea() * 10
    ctx.globalAlpha = 0.08 + alea() * 0.3
    ctx.lineWidth = 0.6 + alea() * 2.4
    ctx.beginPath()
    for (let x = 0; x <= 512; x += 8) {
      const y = y0 + Math.sin(x * freq + phase) * amp + Math.sin(x * 0.05 + i) * 0.8
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  const t = texture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(rep, rep)
  return t
}

/** Dégradé circulaire (lumière, ombre, vapeur) : `arrets` = [position 0..1, couleur]. */
function textureRadiale(arrets: [number, string][]) {
  const [c, ctx] = canvas(256, 256)
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [pos, couleur] of arrets) g.addColorStop(pos, couleur)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return texture(c)
}
