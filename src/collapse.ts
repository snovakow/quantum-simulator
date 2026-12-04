import { collapseShare, collapseTime, type Photon } from './experiment/simulation.ts'

// How a photon's wave collapses to the point it is found at, which the scene and the diagram both draw: its wave stops
// travelling, and for the collapse's time the frozen wave is seen through a window about that point, a Gaussian whose
// radius shrinks from wider than the bench to a small bead, and it grows stronger as it shrinks, so that the whole fan
// of it drains into the bead. The window narrows the wave, and the light is the wave's size squared, so the light is
// narrowed by the window's square

// How the window's radius shrinks: this many bench units times the cube of the share of the collapse still to come,
// on top of the radius of the bead it ends as
const windowReach = 20
const beadRadius = 0.1
// How much stronger than at the start a collapsing wave has grown by the end of its collapse, on top of its own
// strength
const strengthening = 2

// The radius of the window a collapsing wave is seen through, this share of the way through its collapse
export function collapseRadius(share: number): number {
  const remaining = 1 - share
  return windowReach * remaining * remaining * remaining + beadRadius
}

// How many times its own strength a collapsing wave is, this share of the way through its collapse
export function collapseGain(share: number): number {
  return 1 + strengthening * share
}

// Whether a photon's wave has finished collapsing by a time: once its collapse time has passed, as the simulation
// counts it when it drops a photon. Its share of the collapse can come out a hair short of 1 just then
export function collapsed(photon: Photon, time: number): boolean {
  return photon.collapseAt + collapseTime <= time
}

// How much a photon's light counts at a time, before the window: 1 until its wave collapses, then the square of the
// collapse's strengthening, and nothing once the collapse is over
export function collapseWeight(photon: Photon, time: number): number {
  if (collapsed(photon, time)) return 0
  const gain = collapseGain(collapseShare(photon, time))
  return gain * gain
}

// How narrow the window over a photon's light is at a time: 0 until its wave collapses, so the light is seen whole,
// then one over the square of the window's radius
export function collapseNarrowing(photon: Photon, time: number): number {
  if (time < photon.collapseAt) return 0
  const radius = collapseRadius(collapseShare(photon, time))
  return 1 / (radius * radius)
}
