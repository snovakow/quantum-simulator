import { defaultApparatus } from './experiment/bench.ts'
import { createSimulation, fire, hitCapacity, wipe, type Settings } from './experiment/simulation.ts'
import { useExperiment } from './store.ts'

// How many photons a burst lands at once: enough for the pattern to show without waiting for it to build
export const burstSize = 500
// How long before the stopped clock a burst fired while time is paused is taken to have landed, in seconds: long
// enough for its dots to have grown in and their flash to have died away, and for the detector's lamps to have dimmed
const pausedBurstAge = 2

// The one bench the page shows: the scene steps it each frame, and every view of it reads it from here
export const simulation = createSimulation()

// The settings the bench runs under: one object for the page's life, shared by every frame's step and every burst,
// and written over from the store before each use, so that running the bench makes nothing new
const settings: Settings = { detector: false, rate: 0, apparatus: defaultApparatus }

// The settings as the store has them now, written into the one object. A caller keeps it no longer than the call it
// passes it to, since the next caller writes over it
export function currentSettings(): Settings {
  const { detector, rate, apparatus } = useExperiment.getState()
  settings.detector = detector
  settings.rate = rate
  settings.apparatus = apparatus
  return settings
}

// Lands a burst of photons on the screen at once, under the detector and the bench as they are now. The pictures time
// a landing's dots and a find's flash by the bench's clock, which stands still while time is paused, so a burst fired
// then would show nothing until time ran again. Instead it is dated a little before the stopped clock, and shows at
// once as dots already settled, the way a running bench shows a burst a moment after it lands
export function fireBurst(): void {
  const { found, foundAt, hits, time } = simulation
  const first = simulation.written
  const before = { left: found.left, right: found.right, leftAt: foundAt.left, rightAt: foundAt.right }
  fire(simulation, currentSettings(), burstSize, Math.random)
  if (useExperiment.getState().playing) return
  const landed = time - pausedBurstAge
  for (let i = Math.max(first, simulation.written - hitCapacity); i < simulation.written; i++) {
    hits.at[i % hitCapacity] = landed
  }
  // A lamp still flashing from a find made before the burst keeps that flash
  if (found.left !== before.left) foundAt.left = Math.max(before.leftAt, landed)
  if (found.right !== before.right) foundAt.right = Math.max(before.rightAt, landed)
}

// Wipes the screen: its hits and its counts. Photons in flight carry on, and land on the fresh screen
export function clearScreen(): void {
  wipe(simulation)
}
