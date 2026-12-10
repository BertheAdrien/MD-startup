// Rendu 3D de l'objet (Three.js), d'après les rendus de la DA (dossier « videosetscreen loomi ») : un anneau
// posé debout sur la tranche. Face avant en coque blanche mate, dos en tissu gris, entre les deux une bande lumineuse
// de la couleur de la tâche, qui éclaire aussi l'intérieur du trou. Sur la face avant, une platine avec le lecteur NFC
// (en bas) et une jauge de 6 points verts (part des tâches faites). Dessus : boutons ◀ 🔊 ▶ affleurants.
// Rien ne bouge tout seul : seuls la couleur, le flash de validation et la carte que l'on présente s'animent.
// Aucune logique métier ici : la scène affiche une couleur et remonte les clics via `actions`.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'

export type ActionsObjet = {
  precedent: () => void
  suivant: () => void
  annoncer: () => void
  scanner: (membreId: number) => Promise<void>
}
export type CarteMembre = { id: number; nom: string; role: 'gerant' | 'acteur' }

// Dimensions relevées sur les rendus (1 unité ≈ 10 cm). Axe du trou = z, face avant vers +z.
// Profil en (r, h) : r = distance à l'axe, h = profondeur (h > 0 vers l'avant).
const R = 1.5 // rayon extérieur : l'objet fait 2R de haut
const BANDE = 0.05 // demi-épaisseur de la bande lumineuse
const AVANT = 0.65 // face avant (coque blanche)
const ARRIERE = -0.6 // dos (tissu)
const R_PLATINE = 0.87
const R_OUVERTURE = 0.585 // bord intérieur de la platine
const R_TROU = 0.49 // trou traversant
const R_JAUGE = 0.77
const NB_JAUGE = 6
const NFC = new THREE.Vector3(0, R - 0.74, AVANT) // pictogramme du lecteur, en bas de la platine

/** Lit une couleur du thème (variable CSS) ; valeur de secours si absente. */
function couleurTheme(el: HTMLElement, variable: string, secours: string): string {
  return getComputedStyle(el).getPropertyValue(variable).trim() || secours
}

const COULEUR_ETEINTE = new THREE.Color(0, 0, 0)
const VERT = new THREE.Color(0, 1, 0)
const COULEURS_CARTES = ['#2f6fed', '#e8590c', '#7b2ff7', '#0ca678', '#d6336c', '#1098ad']
// Matières des rendus
const COQUE = '#f1efeb' // plastique blanc mat
const PLATINE = '#e3e0db' // un ton plus gris que la coque
const DIFFUSEUR = '#eeebe6' // bande et intérieur du trou, éteints
const GRIS_PICTO = '#7d7872'
const POINT_ETEINT = '#8c8781'
const POINT_ALLUME = '#62f59a'

type Tween = { debut: number; duree: number; maj: (t: number) => void; fin: () => void }
type Cliquable = { mesh: THREE.Object3D; action: () => void; enfoncer?: () => void }

/** Quart d'ellipse de centre (cr, ch) et de rayons (ar, ah), de l'angle t0 à t1 (points du profil d'un tour). */
function arc(cr: number, ch: number, ar: number, ah: number, t0: number, t1: number, n = 24): [number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / n
    return [cr + ar * Math.cos(t), ch + ah * Math.sin(t)]
  })
}

export class SceneObjet {
  private renderer: THREE.WebGLRenderer
  private composer: EffectComposer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  private controls: OrbitControls
  private horloge = new THREE.Clock()
  private raycaster = new THREE.Raycaster()
  private pointeur = new THREE.Vector2()
  private observateur: ResizeObserver
  private animation = 0
  private tweens: Tween[] = []

  // L'objet (centre du trou en (0, R, 0)) et ses parties lumineuses
  private objet = new THREE.Group()
  private matBande!: THREE.MeshStandardMaterial
  private matTrou!: THREE.MeshStandardMaterial
  private matLevre!: THREE.MeshStandardMaterial
  private points: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>[] = []
  private halos: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = []
  private lumiere!: THREE.PointLight
  private flaque!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private couleurActuelle = new THREE.Color(0, 0, 0)
  private couleurCible = new THREE.Color(0, 0, 0)
  private flashJusqua = 0
  private nbJauge = 0

  // Éléments cliquables
  private cliquables: Cliquable[] = []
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
    // Neutre plutôt qu'ACES : les couleurs de la LED restent vives au lieu de tirer vers le blanc
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 0.85
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    conteneur.appendChild(this.renderer.domElement)

    // Vue de trois quarts avant, comme les rendus de la DA
    this.camera.position.set(4.4, 2.6, 8.8)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 1.35, 0.5)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.minDistance = 5
    this.controls.maxDistance = 15
    this.controls.minPolarAngle = Math.PI * 0.2
    this.controls.maxPolarAngle = Math.PI * 0.48 // jamais sous le sol

    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(new OutputPass())

    this.construireStudio()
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

  /** Couleur à afficher (blanc quand tout est fait), ou null = éteint (pas encore d'état). */
  couleur(c: { r: number; g: number; b: number } | null) {
    if (c) this.couleurCible.setRGB(c.r / 255, c.g / 255, c.b / 255, THREE.SRGBColorSpace)
    else this.couleurCible.copy(COULEUR_ETEINTE)
  }

  /** Flash vert de validation. */
  flash() {
    this.flashJusqua = performance.now() + 1200
  }

  /** Jauge : nombre de points verts allumés (0 à 6), en partant d'en haut à gauche, dans le sens horaire. */
  jauge(n: number) {
    this.nbJauge = Math.max(0, Math.min(NB_JAUGE, Math.round(n)))
    this.points.forEach((p, i) => {
      const allume = i < this.nbJauge
      p.material.color.set(allume ? POINT_ALLUME : POINT_ETEINT)
      p.scale.setScalar(allume ? 1.35 : 1)
      this.halos[i].visible = allume
    })
  }

  /** (Re)crée les cartes NFC si la liste des membres a changé. */
  membres(membres: CarteMembre[]) {
    const cle = membres.map((m) => `${m.id}:${m.nom}:${m.role}`).join('|')
    if (cle === this.cleCartes || this.scanEnCours) return
    this.cleCartes = cle
    for (const c of this.cartes) this.scene.remove(c.groupe)
    this.cartes = []

    // Une rangée de cartes posées à plat devant l'objet
    const n = membres.length
    const ecart = Math.min(1.1, 4.6 / Math.max(n, 1))
    membres.forEach((m, i) => {
      const repos = new THREE.Vector3((i - (n - 1) / 2) * ecart, 0.015, 2.7)
      const groupe = this.creerCarte(m, COULEURS_CARTES[i % COULEURS_CARTES.length])
      groupe.position.copy(repos)
      this.scene.add(groupe)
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
          const s = m as THREE.MeshStandardMaterial
          s.map?.dispose()
          s.emissiveMap?.dispose()
          s.bumpMap?.dispose()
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

  /** Studio photo : fond uni qui se fond avec le sol (pas d'horizon), lumière douce de face et contre-jour. */
  private construireStudio() {
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.scene.environment = this.envMap
    this.scene.environmentIntensity = 0.35

    // Fond = token --couleur-scene du thème (theme.css) ; le brouillard efface la limite du sol
    const fond = new THREE.Color(couleurTheme(this.conteneur, '--couleur-scene', '#1f1d1c'))
    this.scene.background = fond
    this.scene.fog = new THREE.Fog(fond, 12, 26)

    // Lumière principale : grande source douce en haut à gauche, comme sur les rendus
    const principale = new THREE.DirectionalLight('#fff6ee', 1.3)
    principale.position.set(-4, 11, 6)
    principale.castShadow = true
    principale.shadow.mapSize.set(2048, 2048)
    for (const cote of ['left', 'bottom'] as const) principale.shadow.camera[cote] = -6
    for (const cote of ['right', 'top'] as const) principale.shadow.camera[cote] = 6
    principale.shadow.bias = -0.0004
    principale.shadow.normalBias = 0.02
    principale.shadow.radius = 14
    this.scene.add(principale)

    // Contre-jour : détache la silhouette du fond
    const contre = new THREE.DirectionalLight('#e6ecff', 1.1)
    contre.position.set(5, 5, -7)
    this.scene.add(contre)

    // Sol de studio, de la couleur du fond
    const sol = new THREE.Mesh(
      new THREE.CircleGeometry(40, 64),
      new THREE.MeshStandardMaterial({ color: fond.clone().multiplyScalar(0.7), roughness: 0.9, metalness: 0 }),
    )
    sol.rotation.x = -Math.PI / 2
    sol.receiveShadow = true
    this.scene.add(sol)

    // Ombre de contact, sous la tranche qui touche le sol
    const ombre = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.2),
      new THREE.MeshBasicMaterial({
        map: textureRadiale([[0, 'rgba(0,0,0,0.6)'], [0.4, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0)']]),
        transparent: true,
        depthWrite: false,
      }),
    )
    ombre.rotation.x = -Math.PI / 2
    ombre.position.y = 0.004
    this.scene.add(ombre)

    // La bande touche le sol : sa couleur s'y dépose, devant et derrière
    this.flaque = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2.8),
      new THREE.MeshBasicMaterial({
        map: textureRadiale([[0, 'rgba(255,255,255,0.95)'], [0.22, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0,
      }),
    )
    this.flaque.rotation.x = -Math.PI / 2
    this.flaque.position.y = 0.008
    this.scene.add(this.flaque)
  }

  private construireObjet() {
    this.objet.position.set(0, R, 0)
    this.scene.add(this.objet)

    // Pièce de révolution autour de l'axe du trou. Profil parcouru dans le sens trigonométrique en (r, h) :
    // les normales pointent vers l'extérieur de la matière.
    const tourner = (profil: [number, number][], mat: THREE.Material, ombre = true) => {
      const m = new THREE.Mesh(new THREE.LatheGeometry(profil.map(([r, h]) => new THREE.Vector2(r, h)), 160), mat)
      m.rotation.x = Math.PI / 2 // l'axe du tour (y) devient l'axe du trou (z)
      // Les parties lumineuses ne portent ni ne reçoivent d'ombre (sinon des rayures apparaissent dans le trou)
      m.castShadow = ombre
      m.receiveShadow = ombre
      this.objet.add(m)
      return m
    }

    // Coque avant : blanc mat, grand arrondi façon pneu jusqu'à la face avant plate
    const coque = new THREE.MeshPhysicalMaterial({ color: COQUE, roughness: 0.5, clearcoat: 0.1, clearcoatRoughness: 0.6 })
    tourner(
      [
        ...arc(R - 0.6, BANDE, 0.6, AVANT - BANDE, 0, Math.PI / 2, 32),
        [R_PLATINE + 0.01, AVANT],
        [R_PLATINE + 0.005, AVANT - 0.03], // fine rainure autour de la platine
      ],
      coque,
    )

    // Dos en tissu gris chiné, arrondi vers l'extérieur et vers le trou
    const tissu = new THREE.MeshStandardMaterial({
      map: textureTissu(),
      bumpMap: textureTissu(true),
      bumpScale: 1.2,
      roughness: 1,
    })
    tissu.map!.repeat.set(14, 2)
    tissu.bumpMap!.repeat.set(14, 2)
    tourner(
      [
        ...arc(R_TROU + 0.18, -0.42, 0.18, 0.18, Math.PI, Math.PI * 1.5, 12),
        ...arc(R - 0.55, -BANDE, 0.55, -BANDE - ARRIERE, Math.PI * 1.5, Math.PI * 2, 28).slice(1),
      ],
      tissu,
    )

    // Bande lumineuse entre l'avant et le dos (diffuseur blanc, qui prend la couleur de la tâche)
    this.matBande = new THREE.MeshStandardMaterial({ color: DIFFUSEUR, roughness: 0.4, emissiveIntensity: 1.8 })
    tourner([[R - 0.004, -BANDE], [R - 0.004, BANDE]], this.matBande, false)

    // Platine avant, rapportée dans la coque
    const platine = new THREE.MeshPhysicalMaterial({ color: PLATINE, roughness: 0.45, clearcoat: 0.1 })
    tourner(
      [
        [R_PLATINE, AVANT - 0.03],
        [R_PLATINE, AVANT - 0.003],
        [R_PLATINE - 0.008, AVANT + 0.004],
        [R_OUVERTURE + 0.015, AVANT + 0.004],
        [R_OUVERTURE + 0.004, AVANT - 0.005],
        [R_OUVERTURE, AVANT - 0.05],
      ],
      platine,
    )

    // Lèvre lumineuse à l'entrée du trou, puis intérieur du trou éclairé (plus intense vers l'avant)
    this.matLevre = new THREE.MeshStandardMaterial({ color: DIFFUSEUR, roughness: 0.5, emissiveIntensity: 1.6 })
    tourner([[R_OUVERTURE, AVANT - 0.05], [R_OUVERTURE, AVANT - 0.15], [R_TROU, AVANT - 0.17]], this.matLevre, false)
    this.matTrou = new THREE.MeshStandardMaterial({
      color: DIFFUSEUR,
      roughness: 0.6,
      emissiveMap: textureDegrade(),
      emissiveIntensity: 1.3,
    })
    tourner([[R_TROU, AVANT - 0.17], [R_TROU, -0.42]], this.matTrou, false)

    // Pictogramme NFC gravé en bas de la platine
    const decor = new THREE.Mesh(
      new THREE.RingGeometry(R_OUVERTURE + 0.02, R_PLATINE - 0.012, 128),
      new THREE.MeshStandardMaterial({ map: texturePlatine(), transparent: true, roughness: 0.45, depthWrite: false }),
    )
    decor.position.z = AVANT + 0.005
    this.objet.add(decor)

    // Jauge : 6 points répartis autour de la platine (tous les 60°, en partant de 30° de part et d'autre du haut)
    const angles = [-30, 30, 90, 150, 210, 270]
    for (const deg of angles) {
      const a = (deg * Math.PI) / 180
      const x = R_JAUGE * Math.sin(a)
      const y = R_JAUGE * Math.cos(a)
      const point = new THREE.Mesh(new THREE.CircleGeometry(0.016, 20), new THREE.MeshBasicMaterial({ color: POINT_ETEINT }))
      point.position.set(x, y, AVANT + 0.006)
      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.16, 0.16),
        new THREE.MeshBasicMaterial({
          map: textureRadiale([[0, 'rgba(98,245,154,0.9)'], [0.35, 'rgba(98,245,154,0.25)'], [1, 'rgba(98,245,154,0)']]),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      halo.position.set(x, y, AVANT + 0.007)
      halo.visible = false
      this.objet.add(point, halo)
      this.points.push(point)
      this.halos.push(halo)
    }

    // Trois boutons sur le dessus, dans la coque : ◀ reculer, 🔊 annoncer, ▶ avancer
    this.creerBouton(-0.33, 'precedent')
    this.creerBouton(0, 'annoncer')
    this.creerBouton(0.33, 'suivant')

    // La bande éclaire le sol là où elle le touche
    this.lumiere = new THREE.PointLight(0x000000, 0, 3.5, 1.6)
    this.lumiere.position.set(0, 0.12, 0)
    this.scene.add(this.lumiere)
  }

  /**
   * Bouton affleurant sur le dessus de la coque avant. `phi` = angle autour du trou depuis le haut (vers la droite
   * si positif). Il suit l'inclinaison de la surface ; son pictogramme est lisible depuis l'avant.
   */
  private creerBouton(phi: number, action: 'precedent' | 'annoncer' | 'suivant') {
    const h = 0.3 // profondeur : au milieu de la coque avant
    const t = Math.asin((h - BANDE) / (AVANT - BANDE))
    const r = R - 0.6 + 0.6 * Math.cos(t) - 0.007 // distance à l'axe de la surface, bouton légèrement enfoncé
    const normale = new THREE.Vector3(Math.sin(phi) * Math.cos(t), Math.cos(phi) * Math.cos(t), Math.sin(t))
    const base = new THREE.Vector3(r * Math.sin(phi), r * Math.cos(phi), h)

    const bouton = new THREE.Group()
    bouton.position.copy(base)
    bouton.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normale)
    const corps = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.02, 48),
      new THREE.MeshPhysicalMaterial({ color: COQUE, roughness: 0.4, clearcoat: 0.2 }),
    )
    const picto = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, 0.2),
      new THREE.MeshStandardMaterial({ map: texturePicto(action), transparent: true, roughness: 0.5, depthWrite: false }),
    )
    picto.rotation.x = -Math.PI / 2 // à plat sur le dessus du bouton, le haut du dessin vers l'arrière
    picto.position.y = 0.0105
    bouton.add(corps, picto)
    this.objet.add(bouton)

    for (const mesh of [corps, picto]) {
      this.cliquables.push({
        mesh,
        action: () => this.actions[action](),
        enfoncer: () =>
          this.tween(160, (k) => bouton.position.copy(base).addScaledVector(normale, -0.012 * Math.sin(k * Math.PI))),
      })
    }
  }

  private creerCarte(m: CarteMembre, couleur: string): THREE.Group {
    const groupe = new THREE.Group()
    const face = new THREE.MeshPhysicalMaterial({ map: textureCarte(m, couleur), roughness: 0.45, clearcoat: 0.3 })
    const tranche = new THREE.MeshStandardMaterial({ color: '#f2f0ec', roughness: 0.5 })
    // Format carte bancaire, posée à plat (face visible = +y)
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.024, 1.36, 2, 0.011), tranche)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData['membreId'] = m.id
    const dessus = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.34), face)
    dessus.rotation.x = -Math.PI / 2
    dessus.position.y = 0.0125
    dessus.userData['membreId'] = m.id
    groupe.add(mesh, dessus)
    return groupe
  }

  // ---------- boucle de rendu ----------

  private boucle = () => {
    this.animation = requestAnimationFrame(this.boucle)
    const dt = Math.min(this.horloge.getDelta(), 0.1)
    const maintenant = performance.now()

    // Tweens (bouton enfoncé, trajet des cartes)
    this.tweens = this.tweens.filter((tw) => {
      const t = Math.min((maintenant - tw.debut) / tw.duree, 1)
      tw.maj(t)
      if (t === 1) tw.fin()
      return t < 1
    })

    // Fondu de couleur de la LED (+ flash vert)
    const cible = maintenant < this.flashJusqua ? VERT : this.couleurCible
    this.couleurActuelle.lerp(cible, 1 - Math.exp(-dt * 7))
    const c = this.couleurActuelle
    const allumee = Math.min(c.r + c.g + c.b, 1) // 0 = éteinte
    this.matBande.emissive.copy(c)
    this.matLevre.emissive.copy(c)
    this.matTrou.emissive.copy(c)
    this.lumiere.color.copy(c)
    this.lumiere.intensity = allumee * 6
    this.flaque.material.color.copy(c)
    this.flaque.material.opacity = allumee * 0.55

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
    // Écran étroit (téléphone en portrait) : on élargit le champ pour tout voir
    this.camera.fov = l / h < 0.9 ? 42 : 30
    this.camera.updateProjectionMatrix()
  }

  // ---------- interactions ----------

  private depart = { x: 0, y: 0 }

  private surPointerDown = (e: PointerEvent) => {
    this.depart = { x: e.clientX, y: e.clientY }
  }

  /** Un clic = pointeur relâché sans avoir bougé (sinon c'est une rotation de la caméra). */
  private surPointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - this.depart.x, e.clientY - this.depart.y) > 6) return
    const touche = this.viser(e)
    if (!touche) return

    const membreId = touche.object.userData['membreId']
    if (typeof membreId === 'number') {
      this.scannerCarte(membreId)
      return
    }
    const c = this.cliquables.find((c) => c.mesh === touche.object)
    if (!c) return
    c.enfoncer?.()
    c.action()
  }

  private surPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    this.renderer.domElement.style.cursor = this.viser(e) ? 'pointer' : 'grab'
  }

  private viser(e: PointerEvent): THREE.Intersection | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointeur.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointeur, this.camera)
    const cibles: THREE.Object3D[] = [...this.cliquables.map((c) => c.mesh), ...this.cartes.flatMap((c) => c.groupe.children)]
    return this.raycaster.intersectObjects(cibles, false)[0] ?? null
  }

  /** La carte que l'on touche se lève, se redresse et passe devant le lecteur NFC, puis retourne à sa place. */
  private async scannerCarte(membreId: number) {
    const carte = this.cartes.find((c) => c.membreId === membreId)
    if (!carte || this.scanEnCours) return
    this.scanEnCours = true
    const g = carte.groupe
    const nfc = NFC.clone().add(new THREE.Vector3(0, 0.05, 0))
    const approche = nfc.clone().add(new THREE.Vector3(0, 0, 0.8))
    const contre = nfc.clone().add(new THREE.Vector3(0, 0, 0.07))
    const leve = carte.repos.clone().add(new THREE.Vector3(0, 0.9, -0.2))
    const debout = Math.PI / 2 // face de la carte tournée vers l'utilisateur

    await this.deplacer(g, leve, 300)
    await this.deplacer(g, approche, 500, debout)
    await this.deplacer(g, contre, 250)
    try {
      await this.actions.scanner(membreId)
    } finally {
      await this.pause(450)
      await this.deplacer(g, approche, 300)
      await this.deplacer(g, leve, 450, 0)
      await this.deplacer(g, carte.repos, 300)
      this.scanEnCours = false
    }
  }

  private deplacer(objet: THREE.Object3D, vers: THREE.Vector3, duree: number, rotationX?: number) {
    const de = objet.position.clone()
    const rDe = objet.rotation.x
    const rVers = rotationX ?? rDe
    return new Promise<void>((fin) =>
      this.tween(
        duree,
        (t) => {
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 // ease in-out
          objet.position.lerpVectors(de, vers, e)
          objet.rotation.x = rDe + (rVers - rDe) * e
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

function texture(c: HTMLCanvasElement, couleur = true) {
  const t = new THREE.CanvasTexture(c)
  if (couleur) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Décor de la platine (vue de face, centre = axe du trou) : pictogramme sans contact en bas, discret. */
function texturePlatine() {
  const [c, ctx] = canvas(1024, 1024)
  const echelle = 512 / (R_PLATINE - 0.012) // pixels par unité (la texture couvre le disque extérieur de l'anneau)
  const x = 512
  const y = 512 + (R - NFC.y) * echelle
  ctx.strokeStyle = GRIS_PICTO
  ctx.lineCap = 'round'
  ctx.lineWidth = 0.011 * echelle
  for (const r of [0.022, 0.042, 0.062]) {
    ctx.beginPath()
    ctx.arc(x - 0.03 * echelle, y, r * echelle, -Math.PI / 3.2, Math.PI / 3.2)
    ctx.stroke()
  }
  return texture(c)
}

/** Pictogramme gris sur fond transparent (dessus d'un bouton) : triangle ◀ / ▶ ou haut-parleur. */
function texturePicto(action: 'precedent' | 'annoncer' | 'suivant') {
  const [c, ctx] = canvas(256, 256)
  ctx.fillStyle = GRIS_PICTO
  ctx.strokeStyle = GRIS_PICTO
  ctx.lineWidth = 14
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (action === 'annoncer') {
    ctx.fillRect(70, 108, 30, 40)
    ctx.beginPath()
    ctx.moveTo(100, 108)
    ctx.lineTo(136, 80)
    ctx.lineTo(136, 176)
    ctx.lineTo(100, 148)
    ctx.closePath()
    ctx.fill()
    for (const r of [26, 50]) {
      ctx.beginPath()
      ctx.arc(142, 128, r, -Math.PI / 4, Math.PI / 4)
      ctx.stroke()
    }
  } else {
    const s = action === 'suivant' ? 1 : -1
    ctx.beginPath()
    ctx.moveTo(128 + s * 48, 128)
    ctx.lineTo(128 - s * 34, 76)
    ctx.lineTo(128 - s * 34, 180)
    ctx.closePath()
    ctx.fill()
  }
  return texture(c)
}

/** Tissu chiné gris clair : fils clairs et foncés mêlés. En `relief`, une version en niveaux de gris pour le bumpMap. */
function textureTissu(relief = false) {
  const [c, ctx] = canvas(256, 256)
  let graine = relief ? 11 : 5
  const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647
  ctx.fillStyle = relief ? '#808080' : '#b9b8b6'
  ctx.fillRect(0, 0, 256, 256)
  // Petits brins de 2 à 5 px, clairs ou foncés, dans les deux sens de la trame
  for (let i = 0; i < 9000; i++) {
    const v = alea() < 0.5 ? (relief ? 40 : 120) + alea() * 40 : (relief ? 190 : 205) + alea() * 40
    ctx.fillStyle = `rgb(${v},${v},${v})`
    const long = 2 + alea() * 3
    if (alea() < 0.5) ctx.fillRect(alea() * 256, alea() * 256, long, 1.4)
    else ctx.fillRect(alea() * 256, alea() * 256, 1.4, long)
  }
  const t = texture(c, !relief)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Intérieur du trou : lumineux à l'avant (v = 0), plus doux vers l'arrière (v = 1). */
function textureDegrade() {
  const [c, ctx] = canvas(4, 128)
  const g = ctx.createLinearGradient(0, 128, 0, 0) // bas du canvas = v 0
  g.addColorStop(0, 'rgb(255,255,255)')
  g.addColorStop(0.5, 'rgb(150,150,150)')
  g.addColorStop(1, 'rgb(60,60,60)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 128)
  return texture(c)
}

function textureCarte(m: CarteMembre, couleur: string) {
  // Ratio de la carte 0.84 × 1.34 ; le haut de la texture est vers l'arrière (-z), lisible depuis la caméra
  const [c, ctx] = canvas(336, 536)
  ctx.fillStyle = '#ece9e4'
  ctx.fillRect(0, 0, c.width, c.height)

  // Pastille de couleur avec l'initiale
  ctx.fillStyle = couleur
  ctx.beginPath()
  ctx.arc(c.width / 2, 170, 78, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = '600 84px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(m.nom.charAt(0).toUpperCase(), c.width / 2, 174)

  // Nom et rôle
  ctx.fillStyle = '#1d1d1f'
  ctx.font = '600 46px system-ui, sans-serif'
  ctx.fillText(m.nom.length > 10 ? m.nom.slice(0, 9) + '…' : m.nom, c.width / 2, 320)
  ctx.fillStyle = '#8a8580'
  ctx.font = '32px system-ui, sans-serif'
  ctx.fillText(m.role === 'gerant' ? 'Gérant' : 'Membre', c.width / 2, 370)

  // Logo sans contact, discret
  ctx.strokeStyle = '#c3beb7'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  for (const r of [12, 26, 40]) {
    ctx.beginPath()
    ctx.arc(c.width / 2 - 20, 466, r, -Math.PI / 3.2, Math.PI / 3.2)
    ctx.stroke()
  }
  return texture(c)
}

/** Dégradé circulaire (lumière, ombre) : `arrets` = [position 0..1, couleur]. */
function textureRadiale(arrets: [number, string][]) {
  const [c, ctx] = canvas(256, 256)
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [pos, couleur] of arrets) g.addColorStop(pos, couleur)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return texture(c)
}
