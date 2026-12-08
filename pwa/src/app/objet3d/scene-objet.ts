// Rendu 3D de l'objet (Three.js), d'après le croquis : un bloc en haut, la bande lumineuse au milieu, un socle.
// Objet en chêne clair, posé sur un buffet en noyer contre un mur, avec un peu de déco autour.
// Dessus : boutons ◀ 🔊 ▶ et lecteur NFC. Façade : grille de l'enceinte. Sur la table : une carte NFC par membre.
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

const COULEUR_ETEINTE = new THREE.Color(0, 0, 0)
const VERT = new THREE.Color(0, 1, 0)
const COULEURS_CARTES = ['#2f6fed', '#e8590c', '#7b2ff7', '#0ca678', '#d6336c', '#1098ad']

type Tween = { debut: number; duree: number; maj: (t: number) => void; fin: () => void }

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

  // LED
  private matBande: THREE.MeshStandardMaterial
  private lumiere: THREE.PointLight
  private couleurActuelle = new THREE.Color(0, 0, 0)
  private couleurCible = new THREE.Color(0, 0, 0)
  private flashJusqua = 0

  // Éléments cliquables
  private boutons: { mesh: THREE.Mesh; action: () => void }[] = []
  private grille!: THREE.Mesh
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

    this.camera.position.set(0, 5.4, 11.5)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 1.7, 0.6)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.minDistance = 5
    this.controls.maxDistance = 16
    this.controls.maxPolarAngle = Math.PI * 0.47 // pas sous le plateau
    this.controls.minAzimuthAngle = -1.0 // pas derrière le mur
    this.controls.maxAzimuthAngle = 1.0

    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.8, 0.5, 1.0))
    this.composer.addPass(new OutputPass())

    this.construireDecor()
    this.construireObjet()
    this.matBande = (this.scene.getObjectByName('bande') as THREE.Mesh).material as THREE.MeshStandardMaterial
    this.lumiere = this.scene.getObjectByName('lumiere-led') as THREE.PointLight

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
    this.flashJusqua = performance.now() + 1200
  }

  /** (Re)crée les cartes NFC si la liste des membres a changé. */
  membres(membres: CarteMembre[]) {
    const cle = membres.map((m) => `${m.id}:${m.nom}:${m.role}`).join('|')
    if (cle === this.cleCartes || this.scanEnCours) return
    this.cleCartes = cle
    for (const c of this.cartes) this.scene.remove(c.groupe)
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

  private construireDecor() {
    // Ambiance intérieure en fin de journée : reflets doux + lumière chaude venant d'une fenêtre à gauche
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.scene.environment = this.envMap
    this.scene.environmentIntensity = 0.3
    this.scene.background = new THREE.Color('#2a2420')
    this.scene.add(new THREE.HemisphereLight('#ffe9cf', '#3a2a1f', 0.35))

    const fenetre = new THREE.DirectionalLight('#ffd6a0', 2.2)
    fenetre.position.set(-7, 10, 7)
    fenetre.castShadow = true
    fenetre.shadow.mapSize.set(2048, 2048)
    fenetre.shadow.camera.left = -9
    fenetre.shadow.camera.right = 9
    fenetre.shadow.camera.top = 9
    fenetre.shadow.camera.bottom = -9
    fenetre.shadow.bias = -0.0005
    fenetre.shadow.radius = 5
    this.scene.add(fenetre)

    const ajouter = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(x, y, z)
      m.castShadow = true
      m.receiveShadow = true
      this.scene.add(m)
      return m
    }

    // Mur peint
    const mur = ajouter(
      new THREE.PlaneGeometry(40, 20),
      new THREE.MeshStandardMaterial({ map: textureMur(), roughness: 0.95 }),
      0,
      4,
      -3.2,
    )
    mur.castShadow = false

    // Buffet en noyer : plateau, caisson, tiroirs et poignées laiton
    const noyer = new THREE.MeshStandardMaterial({ map: textureBois('#6a4530', '#3e2618', 3), roughness: 0.45 })
    const noyerFonce = new THREE.MeshStandardMaterial({ map: textureBois('#553624', '#33200f', 2), roughness: 0.55 })
    const laiton = new THREE.MeshStandardMaterial({ color: '#c9a45c', metalness: 0.9, roughness: 0.3 })
    ajouter(new RoundedBoxGeometry(14, 0.36, 6, 3, 0.08), noyer, 0, -0.18, -0.15)
    ajouter(new THREE.BoxGeometry(13.4, 6, 5.4), noyerFonce, 0, -3.36, -0.3)
    for (const x of [-4.45, 0, 4.45]) {
      ajouter(new RoundedBoxGeometry(4.3, 1.7, 0.12, 2, 0.04), noyer, x, -1.35, 2.42)
      const poignee = ajouter(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 12), laiton, x, -0.85, 2.56)
      poignee.rotation.z = Math.PI / 2
    }

    // Plante dans un pot en terre cuite (à gauche)
    const terreCuite = new THREE.MeshStandardMaterial({ color: '#b5653f', roughness: 0.85 })
    ajouter(new THREE.CylinderGeometry(0.62, 0.46, 1.05, 32), terreCuite, -4.6, 0.525, -1.1)
    const terre = ajouter(
      new THREE.CircleGeometry(0.58, 32),
      new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 1 }),
      -4.6,
      1.0,
      -1.1,
    )
    terre.rotation.x = -Math.PI / 2
    const feuillage = new THREE.MeshStandardMaterial({ color: '#4c7a46', roughness: 0.6, side: THREE.DoubleSide })
    for (let i = 0; i < 11; i++) {
      const pivot = new THREE.Group()
      pivot.position.set(-4.6, 1.0, -1.1)
      pivot.rotation.set(0, (i / 11) * Math.PI * 2 + i * 0.4, 0.25 + (i % 3) * 0.22)
      const feuille = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), feuillage)
      feuille.scale.set(0.24, 0.95 + (i % 4) * 0.15, 0.05)
      feuille.position.y = feuille.scale.y * 0.95
      feuille.castShadow = true
      pivot.add(feuille)
      this.scene.add(pivot)
    }

    // Pile de livres et petit vase (à droite)
    const livres: [number, number, number, string, number][] = [
      [1.9, 0.3, 1.4, '#2f4858', 0.12],
      [1.7, 0.26, 1.3, '#c8a96a', -0.08],
      [1.8, 0.28, 1.3, '#8c3b2e', 0.2],
    ]
    let y = 0
    for (const [l, h, p, couleur, rot] of livres) {
      const livre = ajouter(
        new RoundedBoxGeometry(l, h, p, 2, 0.03),
        new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.7 }),
        4.4,
        y + h / 2,
        -1.0,
      )
      livre.rotation.y = rot
      y += h
    }
    ajouter(
      new THREE.SphereGeometry(0.42, 32, 20),
      new THREE.MeshStandardMaterial({ color: '#ece6dc', roughness: 0.75 }),
      4.4,
      y + 0.38,
      -1.0,
    )
    const tige = ajouter(
      new THREE.CylinderGeometry(0.015, 0.015, 1.4, 6),
      new THREE.MeshStandardMaterial({ color: '#a88b5e', roughness: 0.8 }),
      4.48,
      y + 1.25,
      -1.0,
    )
    tige.rotation.z = -0.15

    // Cadre au mur
    const chene = new THREE.MeshStandardMaterial({ map: textureBois('#d4b48a', '#a9824f', 1), roughness: 0.5 })
    ajouter(new THREE.BoxGeometry(2.9, 2.05, 0.1), chene, 3.4, 3.9, -3.14)
    const affiche = ajouter(
      new THREE.PlaneGeometry(2.55, 1.7),
      new THREE.MeshStandardMaterial({ map: textureTableau(), roughness: 0.9 }),
      3.4,
      3.9,
      -3.085,
    )
    affiche.castShadow = false
  }

  private construireObjet() {
    const blanc = new THREE.MeshStandardMaterial({ map: textureBois('#d8b98d', '#b08757', 1), roughness: 0.42 })

    const bloc = (l: number, h: number, y: number, mat: THREE.Material, nom?: string) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(l, h, l, 4, 0.12), mat)
      m.position.y = y + h / 2
      m.castShadow = true
      m.receiveShadow = true
      if (nom) m.name = nom
      this.scene.add(m)
      return m
    }

    bloc(SOCLE.l, SOCLE.h, 0, blanc)
    bloc(HAUT.l, HAUT.h, Y_HAUT, blanc)

    // Bande lumineuse : diffuseur opalin, sa couleur émise suit la LED
    const bande = bloc(
      BANDE.l,
      BANDE.h,
      Y_BANDE,
      new THREE.MeshStandardMaterial({ color: '#b3aea6', roughness: 0.3, emissive: 0x000000, emissiveIntensity: 2.4 }),
      'bande',
    )
    bande.castShadow = false

    // Lumière ponctuelle au cœur de la bande : éclaire la table et le dessous du bloc
    const lumiere = new THREE.PointLight(0x000000, 0, 9, 1.6)
    lumiere.name = 'lumiere-led'
    lumiere.position.set(0, Y_BANDE + BANDE.h / 2, 0)
    this.scene.add(lumiere)

    // Grille de l'enceinte en façade (cliquable = annoncer)
    this.grille = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.95),
      new THREE.MeshStandardMaterial({ map: textureGrille(), transparent: true, roughness: 0.8 }),
    )
    this.grille.position.set(0, Y_HAUT + HAUT.h * 0.5, HAUT.l / 2 + 0.002)
    this.scene.add(this.grille)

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
      this.scene.add(mesh)
      this.boutons.push({ mesh, action: () => this.actions[action]() })
    }

    // Lecteur NFC : zone marquée sur le dessus
    const lecteur = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 48),
      new THREE.MeshStandardMaterial({ map: textureNfc(), transparent: true, roughness: 0.6 }),
    )
    lecteur.rotation.x = -Math.PI / 2
    lecteur.position.copy(NFC).add(new THREE.Vector3(0, 0.003, 0))
    this.scene.add(lecteur)
  }

  private creerCarte(m: CarteMembre, couleur: string): THREE.Group {
    const groupe = new THREE.Group()
    const face = new THREE.MeshStandardMaterial({ map: textureCarte(m, couleur), roughness: 0.45 })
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

    // Fondu de couleur de la LED (+ flash vert)
    const cible = maintenant < this.flashJusqua ? VERT : this.couleurCible
    this.couleurActuelle.lerp(cible, 1 - Math.exp(-dt * 7))
    this.matBande.emissive.copy(this.couleurActuelle)
    this.lumiere.color.copy(this.couleurActuelle)
    const intensite = this.couleurActuelle.r + this.couleurActuelle.g + this.couleurActuelle.b
    this.lumiere.intensity = Math.min(intensite, 1) * 14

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
    if (cible === this.grille) {
      this.actions.annoncer()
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
      this.grille,
      ...this.cartes.map((c) => c.groupe.children[0]),
    ]
    return this.raycaster.intersectObjects(cliquables, false)[0]?.object ?? null
  }

  private enfoncer(mesh: THREE.Object3D) {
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

function textureGrille() {
  const [c, ctx] = canvas(512, 286)
  ctx.fillStyle = '#3b2617'
  for (let y = 18; y < c.height - 10; y += 22) {
    for (let x = 18 + ((y / 22) % 2) * 11; x < c.width - 10; x += 22) {
      ctx.beginPath()
      ctx.arc(x, y, 6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  return texture(c)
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

/** Peinture mate vert sauge, légèrement irrégulière. */
function textureMur() {
  const [c, ctx] = canvas(256, 256)
  ctx.fillStyle = '#4e6658'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.035)'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2)
  }
  const t = texture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(8, 4)
  return t
}

/** Petite affiche abstraite pour le cadre. */
function textureTableau() {
  const [c, ctx] = canvas(480, 320)
  ctx.fillStyle = '#efe6d8'
  ctx.fillRect(0, 0, 480, 320)
  ctx.fillStyle = '#d9822b'
  ctx.beginPath()
  ctx.arc(190, 170, 92, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2f4858'
  ctx.beginPath()
  ctx.arc(300, 210, 70, Math.PI, 0)
  ctx.fill()
  ctx.strokeStyle = '#8c3b2e'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(70, 262)
  ctx.lineTo(410, 262)
  ctx.stroke()
  return texture(c)
}
