// Sons de l'objet, générés avec Web Audio (aucun fichier à charger).
// Les navigateurs ne jouent un son qu'après un geste de l'utilisateur : le contexte audio est créé
// ou réactivé au premier appui sur la page (voir debloquerSon), puis il reste disponible.

let contexte: AudioContext | null = null

function audio(): AudioContext | null {
  if (!contexte) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    contexte = new Ctx()
  }
  if (contexte.state === 'suspended') contexte.resume().catch(() => {})
  return contexte
}

/** À appeler une fois sur la page de l'objet : le premier appui débloque le son pour la suite. */
export function debloquerSon() {
  const debloquer = () => audio()
  document.addEventListener('pointerdown', debloquer, { once: true })
  document.addEventListener('keydown', debloquer, { once: true })
}

/** Petit carillon montant (do, mi, sol, do) : la tâche est validée. */
export function sonValidation() {
  const ctx = audio()
  if (!ctx) return
  const notes = [523.25, 659.25, 783.99, 1046.5]
  const depart = ctx.currentTime + 0.02
  notes.forEach((frequence, i) => {
    const debut = depart + i * 0.09
    const osc = ctx.createOscillator()
    const volume = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = frequence
    // Attaque rapide puis extinction douce, pour éviter les claquements
    volume.gain.setValueAtTime(0, debut)
    volume.gain.linearRampToValueAtTime(0.25, debut + 0.015)
    volume.gain.exponentialRampToValueAtTime(0.001, debut + (i === notes.length - 1 ? 0.6 : 0.25))
    osc.connect(volume).connect(ctx.destination)
    osc.start(debut)
    osc.stop(debut + 0.65)
  })
}
