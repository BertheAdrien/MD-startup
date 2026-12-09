// Rendu 3D de l'objet (Three.js), façon photo produit en studio : fond uni sans horizon, éclairage doux.
// L'objet : un socle en chêne, un anneau lumineux en verre dépoli (la couleur de la tâche), un corps en céramique
// mate. Dessus : boutons tactiles ◀ 🔊 ▶ et lecteur NFC. Devant : une carte NFC par membre.
// Pas de bloom : la lueur est un halo de la couleur de la tâche. Rien ne bouge tout seul : seuls la couleur, le flash de validation et la carte que l'on pose s'animent.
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

// Dimensions (1 unité ≈ 5 cm)
const RAYON = 1.5
const SOCLE_H = 0.34
const ANNEAU_H = 0.26
const Y_CORPS = SOCLE_H + ANNEAU_H
const Y_DESSUS = 2.45 // dessus plat du corps
const Y_BOUTON = Y_DESSUS + 0.012
const NFC = new THREE.Vector3(0, Y_DESSUS, -0.5) // centre du lecteur sur le dessus

/** Lit une couleur du thème (variable CSS) ; valeur de secours si absente. */
function couleurTheme(el: HTMLElement, variable: string, secours: string): string {
  return getComputedStyle(el).getPropertyValue(variable).trim() || secours
}

const COULEUR_ETEINTE = new THREE.Color(0, 0, 0)
const VERT = new THREE.Color(0, 1, 0)
const COULEURS_CARTES = ['#2f6fed', '#e8590c', '#7b2ff7', '#0ca678', '#d6336c', '#1098ad']
const CERAMIQUE = '#ddd6cc'
const GRIS_ICONE = '#8f877e'

type Tween = { debut: number; duree: number; maj: (t: number) => void; fin: () => void }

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

  // LED et ce qu'elle éclaire
  private matAnneau!: THREE.MeshPhysicalMaterial
  private lumiere!: THREE.PointLight
  private flaque!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private lueur!: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>
  private couleurActuelle = new THREE.Color(0, 0, 0)
  private couleurCible = new THREE.Color(0, 0, 0)
  private flashJusqua = 0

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
    // Neutre plutôt qu'ACES : les couleurs de la LED restent vives au lieu de tirer vers le blanc
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 0.8
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    conteneur.appendChild(this.renderer.domElement)

    this.camera.position.set(0, 4.2, 11)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 1.2, 0.7)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.minDistance = 6
    this.controls.maxDistance = 15
    this.controls.minPolarAngle = Math.PI * 0.2
    this.controls.maxPolarAngle = Math.PI * 0.46 // jamais sous le sol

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

  /** (Re)crée les cartes NFC si la liste des membres a changé. */
  membres(membres: CarteMembre[]) {
    const cle = membres.map((m) => `${m.id}:${m.nom}:${m.role}`).join('|')
    if (cle === this.cleCartes || this.scanEnCours) return
    this.cleCartes = cle
    for (const c of this.cartes) this.scene.remove(c.groupe)
    this.cartes = []

    // Une rangée de cartes bien alignées devant l'objet
    const n = membres.length
    const ecart = Math.min(1.1, 4.6 / Math.max(n, 1))
    membres.forEach((m, i) => {
      const repos = new THREE.Vector3((i - (n - 1) / 2) * ecart, 0.015, 2.9)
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

  /** Studio photo : fond uni qui se fond avec le sol (pas d'horizon), lumière douce de face et contre-jour. */
  private construireStudio() {
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.scene.environment = this.envMap
    this.scene.environmentIntensity = 0.3

    // Fond = token --couleur-scene du thème (theme.css) ; le brouillard efface la limite du sol
    const fond = new THREE.Color(couleurTheme(this.conteneur, '--couleur-scene', '#1f1d1c'))
    this.scene.background = fond
    this.scene.fog = new THREE.Fog(fond, 12, 26)

    // Lumière principale : grande source douce en haut à gauche
    const principale = new THREE.DirectionalLight('#fff4e8', 1.2)
    principale.position.set(-5, 9, 6)
    principale.castShadow = true
    principale.shadow.mapSize.set(2048, 2048)
    for (const cote of ['left', 'bottom'] as const) principale.shadow.camera[cote] = -6
    for (const cote of ['right', 'top'] as const) principale.shadow.camera[cote] = 6
    principale.shadow.bias = -0.0004
    principale.shadow.normalBias = 0.02
    principale.shadow.radius = 8
    this.scene.add(principale)

    // Contre-jour : détache la silhouette du fond
    const contre = new THREE.DirectionalLight('#dfe8ff', 0.7)
    contre.position.set(4, 5, -7)
    this.scene.add(contre)

    // Sol de studio, de la couleur du fond
    const sol = new THREE.Mesh(
      new THREE.CircleGeometry(40, 64),
      new THREE.MeshStandardMaterial({ color: fond.clone().multiplyScalar(0.7), roughness: 0.95, metalness: 0 }),
    )
    sol.rotation.x = -Math.PI / 2
    sol.receiveShadow = true
    this.scene.add(sol)

    // Ombre de contact, très douce, juste sous l'objet
    const ombre = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 4.6),
      new THREE.MeshBasicMaterial({
        map: textureRadiale([[0, 'rgba(0,0,0,0.55)'], [0.45, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0)']]),
        transparent: true,
        depthWrite: false,
      }),
    )
    ombre.rotation.x = -Math.PI / 2
    ombre.position.y = 0.004
    this.scene.add(ombre)

    // La couleur de la tâche se dépose sur le sol autour de l'objet
    this.flaque = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 9),
      new THREE.MeshBasicMaterial({
        map: textureRadiale([[0, 'rgba(255,255,255,0.9)'], [0.28, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]),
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
    const tourner = (profil: [number, number][], mat: THREE.Material) => {
      const m = new THREE.Mesh(
        new THREE.LatheGeometry(
          profil.map(([x, y]) => new THREE.Vector2(x, y)),
          128,
        ),
        mat,
      )
      m.castShadow = true
      m.receiveShadow = true
      this.scene.add(m)
      return m
    }

    // Socle en chêne huilé, arêtes adoucies
    const chene = new THREE.MeshPhysicalMaterial({
      map: textureBois('#c9a27a', '#b08a62', 1),
      roughness: 0.55,
      clearcoat: 0.25,
      clearcoatRoughness: 0.6,
    })
    tourner(
      [
        [0, 0],
        [RAYON - 0.06, 0],
        [RAYON, 0.05],
        [RAYON, SOCLE_H - 0.03],
        [RAYON - 0.04, SOCLE_H],
        [0, SOCLE_H],
      ],
      chene,
    )

    // Anneau lumineux : verre dépoli laiteux, légèrement en retrait ; sa lumière émise suit la LED
    // Couleur de base sombre : éteint, l'anneau est gris fumé ; allumé, on ne voit que la couleur de la tâche
    this.matAnneau = new THREE.MeshPhysicalMaterial({
      color: '#2b2927',
      roughness: 0.35,
      emissive: 0x000000,
      emissiveIntensity: 2.2,
    })
    const anneau = tourner(
      [
        [0, SOCLE_H],
        [RAYON - 0.07, SOCLE_H],
        [RAYON - 0.07, Y_CORPS],
        [0, Y_CORPS],
      ],
      this.matAnneau,
    )
    anneau.castShadow = false

    this.lumiere = new THREE.PointLight(0x000000, 0, 8, 1.8)
    this.lumiere.position.set(0, SOCLE_H + ANNEAU_H / 2, 0)
    this.scene.add(this.lumiere)

    // Lueur dans la rainure de l'anneau, de la couleur de la tâche uniquement. Elle reste à l'intérieur de la
    // silhouette de l'objet : un halo plus large dessinait des lignes sur les bords.
    this.lueur = new THREE.Mesh(
      new THREE.CylinderGeometry(RAYON - 0.02, RAYON - 0.02, ANNEAU_H + 0.06, 128, 1, true),
      new THREE.MeshBasicMaterial({
        map: textureLueur(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.FrontSide,
        opacity: 0,
      }),
    )
    this.lueur.position.y = SOCLE_H + ANNEAU_H / 2
    this.scene.add(this.lueur)

    // Corps en céramique mate : cylindre aux épaules arrondies, dessus plat
    const ceramique = new THREE.MeshPhysicalMaterial({
      color: CERAMIQUE,
      roughness: 0.62,
      clearcoat: 0.15,
      clearcoatRoughness: 0.5,
    })
    const epaule = 0.42
    const profilCorps: [number, number][] = [
      [0, Y_CORPS],
      [RAYON - 0.04, Y_CORPS],
      [RAYON, Y_CORPS + 0.04],
      [RAYON, Y_DESSUS - epaule],
    ]
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * (Math.PI / 2)
      profilCorps.push([RAYON - epaule + Math.cos(a) * epaule, Y_DESSUS - epaule + Math.sin(a) * epaule])
    }
    profilCorps.push([0, Y_DESSUS])
    tourner(profilCorps, ceramique)

    // Boutons tactiles affleurants, même céramique, pictogrammes gris
    const boutons: [number, 'precedent' | 'annoncer' | 'suivant'][] = [
      [-0.5, 'precedent'],
      [0, 'annoncer'],
      [0.5, 'suivant'],
    ]
    for (const [x, action] of boutons) {
      const dessus = new THREE.MeshPhysicalMaterial({ map: textureBouton(action), roughness: 0.5 })
      const cote = new THREE.MeshPhysicalMaterial({ color: '#ddd7cf', roughness: 0.5 })
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 48), [cote, dessus, cote])
      mesh.position.set(x, Y_BOUTON, 0.42)
      mesh.rotation.y = Math.PI / 2 // oriente le dessin du dessus face à l'utilisateur
      this.scene.add(mesh)
      this.boutons.push({ mesh, action: () => this.actions[action]() })
    }

    // Lecteur NFC : pictogramme gravé sur le dessus
    const lecteur = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 48),
      new THREE.MeshStandardMaterial({ map: textureNfc(), transparent: true, roughness: 0.6 }),
    )
    lecteur.rotation.x = -Math.PI / 2
    lecteur.position.copy(NFC).add(new THREE.Vector3(0, 0.003, 0))
    this.scene.add(lecteur)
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

    // Tweens (boutons enfoncés, trajet des cartes)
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
    this.matAnneau.emissive.copy(c)
    this.lumiere.color.copy(c)
    this.lumiere.intensity = allumee * 9
    this.flaque.material.color.copy(c)
    this.flaque.material.opacity = allumee * 0.6
    this.lueur.material.color.copy(c)
    this.lueur.material.opacity = allumee * 0.6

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
    const cliquables: THREE.Object3D[] = [...this.boutons.map((b) => b.mesh), ...this.cartes.flatMap((c) => c.groupe.children)]
    return this.raycaster.intersectObjects(cliquables, false)[0]?.object ?? null
  }

  private enfoncer(mesh: THREE.Object3D) {
    this.tween(140, (t) => (mesh.position.y = Y_BOUTON - 0.02 * Math.sin(t * Math.PI)))
  }

  /** La carte que l'on touche vient se poser sur le lecteur NFC, puis retourne à sa place. */
  private async scannerCarte(membreId: number) {
    const carte = this.cartes.find((c) => c.membreId === membreId)
    if (!carte || this.scanEnCours) return
    this.scanEnCours = true
    const g = carte.groupe
    const auDessus = NFC.clone().add(new THREE.Vector3(0, 0.8, 0))
    const posee = NFC.clone().add(new THREE.Vector3(0, 0.02, 0))
    const leve = carte.repos.clone().add(new THREE.Vector3(0, 1.0, -0.3))

    await this.deplacer(g, leve, 300)
    await this.deplacer(g, auDessus, 500)
    await this.deplacer(g, posee, 250)
    try {
      await this.actions.scanner(membreId)
    } finally {
      await this.pause(450)
      await this.deplacer(g, leve, 450)
      await this.deplacer(g, carte.repos, 300)
      this.scanEnCours = false
    }
  }

  private deplacer(objet: THREE.Object3D, vers: THREE.Vector3, duree: number) {
    const de = objet.position.clone()
    return new Promise<void>((fin) =>
      this.tween(
        duree,
        (t) => {
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 // ease in-out
          objet.position.lerpVectors(de, vers, e)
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
  t.anisotropy = 8
  return t
}

function textureBouton(action: 'precedent' | 'annoncer' | 'suivant') {
  const [c, ctx] = canvas(256, 256)
  ctx.fillStyle = '#e4dfd8'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = GRIS_ICONE
  ctx.strokeStyle = GRIS_ICONE
  ctx.lineWidth = 12
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // Le dessus du cylindre est vu depuis +y avec le haut de la texture vers -z (l'arrière de l'objet)
  if (action === 'precedent' || action === 'suivant') {
    const s = action === 'suivant' ? 1 : -1
    ctx.beginPath()
    ctx.moveTo(128 + s * 40, 128)
    ctx.lineTo(128 - s * 28, 84)
    ctx.lineTo(128 - s * 28, 172)
    ctx.closePath()
    ctx.fill()
  } else {
    // Haut-parleur + ondes
    ctx.fillRect(76, 110, 26, 36)
    ctx.beginPath()
    ctx.moveTo(102, 110)
    ctx.lineTo(132, 86)
    ctx.lineTo(132, 170)
    ctx.lineTo(102, 146)
    ctx.closePath()
    ctx.fill()
    for (const r of [24, 44]) {
      ctx.beginPath()
      ctx.arc(138, 128, r, -Math.PI / 4, Math.PI / 4)
      ctx.stroke()
    }
  }
  return texture(c)
}

function textureNfc() {
  const [c, ctx] = canvas(256, 256)
  ctx.strokeStyle = GRIS_ICONE
  ctx.globalAlpha = 0.7
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(128, 128, 122, 0, Math.PI * 2)
  ctx.stroke()
  // Ondes « sans contact »
  ctx.lineWidth = 11
  ctx.lineCap = 'round'
  for (const r of [26, 50, 74]) {
    ctx.beginPath()
    ctx.arc(92, 128, r, -Math.PI / 3.4, Math.PI / 3.4)
    ctx.stroke()
  }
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

/** Bois procédural : fond + veines ondulées, discrètes. `rep` = répétitions de la texture. */
function textureBois(clair: string, fonce: string, rep: number) {
  const [c, ctx] = canvas(1024, 256)
  ctx.fillStyle = clair
  ctx.fillRect(0, 0, c.width, c.height)
  let graine = 7
  const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647
  ctx.strokeStyle = fonce
  for (let i = 0; i < 70; i++) {
    const y0 = alea() * c.height
    const amp = 1 + alea() * 3
    const freq = 0.002 + alea() * 0.006
    const phase = alea() * 10
    ctx.globalAlpha = 0.05 + alea() * 0.18
    ctx.lineWidth = 0.5 + alea() * 1.8
    ctx.beginPath()
    for (let x = 0; x <= c.width; x += 8) {
      const y = y0 + Math.sin(x * freq + phase) * amp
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

/** Bande verticale : opaque au centre, transparente en haut et en bas (lueur de l'anneau). */
function textureLueur() {
  const [c, ctx] = canvas(4, 128)
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, 'rgba(255,255,255,0)')
  g.addColorStop(0.5, 'rgba(255,255,255,1)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 128)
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
