import {
  beamSpread,
  distance,
  drawnWavelength,
  packetLength,
  pathToSlits,
  screenDistance,
  slitFalloff,
  slitWidth,
  sourceDistance,
  sourceFalloff,
  waveSpeed,
  type Apparatus,
} from './bench.ts'

// One photon's probability wave on the bench: a short packet that spreads from the source, goes through both slits
// and, behind them, interferes with itself. These functions are the pure twin of the TSL shader that draws the wave,
// which mirrors them line for line, so the two must be changed together

// One of the two slits: -1 is the left one, at negative across, and 1 the right
export type Side = -1 | 1

// The wave at a point, as a complex number. Its squared size is how likely the photon is to be found there
export interface Complex {
  // What a crest and a trough are: a crest where it is positive, a trough where it is negative
  real: number
  // The same wave a quarter of a turn on, which with the real part gives the wave's size whatever its phase
  imaginary: number
}

// One wave's part in the whole at a point: the source's, or one slit's
export interface WavePart {
  // How strong it is there, before its packet's envelope is counted. Far off a slit's own axis it can be negative,
  // the wave there being turned over
  strength: number
  // The path it has travelled from the source to reach the point
  path: number
}

// How much the wave's phase advances for each bench unit of path
export function waveNumber(apparatus: Apparatus): number {
  return (2 * Math.PI) / drawnWavelength(apparatus)
}

// How much the wave's phase advances each second
export function angularFrequency(apparatus: Apparatus): number {
  return waveNumber(apparatus) * waveSpeed
}

// How a single slit spreads the light that passes through it: 1 straight ahead, falling away to the sides, and
// negative past the angle where the light from across its width cancels
export function sinc(x: number): number {
  return Math.abs(x) < 1e-6 ? 1 : Math.sin(x) / x
}

// A packet's envelope at a point this far along the wave's path, this long after the packet left the source: 1 at the
// packet's middle, falling away ahead of it and behind
export function envelope(path: number, age: number): number {
  const offset = path - waveSpeed * age
  return Math.exp(-(offset * offset) / (2 * packetLength * packetLength))
}

// The source's wave in front of the barrier: a circular wave in a forward beam, weakening with distance
export function sourceWave(along: number, across: number): WavePart {
  const forward = along + sourceDistance
  const path = distance(forward, across)
  const angle = Math.atan2(Math.abs(across), forward)
  const beam = Math.exp(-(angle * angle) / (2 * beamSpread * beamSpread))
  return { strength: beam / Math.sqrt(1 + path / sourceFalloff), path }
}

// One slit's wave behind the barrier: a circular wave from the slit's centre, spread by the slit's width as a single
// slit diffracts it, and as strong at the slit as the source's wave is there
export function slitWave(apparatus: Apparatus, side: Side, along: number, across: number): WavePart {
  const slit = (side * apparatus.slitSeparation) / 2
  const offset = across - slit
  const reach = distance(along, offset)
  // The sine of the angle off the slit's own axis, which at the slit itself is no angle at all
  const sine = reach > 1e-6 ? offset / reach : 0
  const spread = sinc((Math.PI * slitWidth * sine) / drawnWavelength(apparatus))
  const atSlit = sourceWave(0, slit).strength
  return { strength: (atSlit * spread) / Math.sqrt(1 + reach / slitFalloff), path: pathToSlits(apparatus) + reach }
}

// One part of the wave as a complex number, this long after its packet left the source: its strength under the
// packet's envelope, at the phase its path and the time have brought it to
function part(apparatus: Apparatus, { strength, path }: WavePart, age: number): Complex {
  const size = strength * envelope(path, age)
  const phase = waveNumber(apparatus) * path - angularFrequency(apparatus) * age
  return { real: size * Math.cos(phase), imaginary: size * Math.sin(phase) }
}

// The whole wave at a point on the bench, this long after one packet left the source: the source's wave in front of
// the barrier, and the sum of the two slits' waves behind it
export function waveAt(apparatus: Apparatus, along: number, across: number, age: number): Complex {
  if (along < 0) return part(apparatus, sourceWave(along, across), age)
  const left = part(apparatus, slitWave(apparatus, -1, along, across), age)
  const right = part(apparatus, slitWave(apparatus, 1, along, across), age)
  return { real: left.real + right.real, imaginary: left.imaginary + right.imaginary }
}

// How much one packet's two halves, the left slit's and the right's, still overlap where their paths differ by this
// much: wholly where the paths are equal, and less the more of the packet's own length they differ by
function overlap(difference: number): number {
  return Math.exp(-(difference * difference) / (4 * packetLength * packetLength))
}

// How brightly the screen is lit at a point across it once many unobserved packets have landed: the two slits' waves
// added and squared, with the interference between them weakened where one packet's two paths differ by much of its
// own length, so the fringes fade a little toward the screen's edges
export function screenIntensity(apparatus: Apparatus, across: number): number {
  const left = slitWave(apparatus, -1, screenDistance, across)
  const right = slitWave(apparatus, 1, screenDistance, across)
  const difference = left.path - right.path
  return (
    left.strength * left.strength +
    right.strength * right.strength +
    2 * left.strength * right.strength * overlap(difference) * Math.cos(waveNumber(apparatus) * difference)
  )
}

// How much of a packet's light is at a point this far along the wave's path once the packet's middle has travelled
// this far from the source: its envelope squared, 1 at the packet's middle
export function packetLight(path: number, travelled: number): number {
  const offset = path - travelled
  return Math.exp(-(offset * offset) / (packetLength * packetLength))
}

// One photon's light at a point on the bench once its packet's middle has travelled this far from the source: the
// squared size of its wave, which is how likely the photon is to be found there. It is waveAt squared, written
// without the wave's phase, which is the form a picture can add up over many photons: each photon interferes only
// with itself, so the photons on the bench add their light and never their waves. Behind the barrier the two slits'
// lights are joined by their interference, which for a Gaussian packet is as bright as the packet is midway between
// the two paths
export function lightAt(apparatus: Apparatus, along: number, across: number, travelled: number): number {
  if (along < 0) {
    const source = sourceWave(along, across)
    return source.strength * source.strength * packetLight(source.path, travelled)
  }
  const left = slitWave(apparatus, -1, along, across)
  const right = slitWave(apparatus, 1, along, across)
  const difference = left.path - right.path
  const interference = overlap(difference) * Math.cos(waveNumber(apparatus) * difference)
  return (
    left.strength * left.strength * packetLight(left.path, travelled) +
    right.strength * right.strength * packetLight(right.path, travelled) +
    2 * left.strength * right.strength * interference * packetLight((left.path + right.path) / 2, travelled)
  )
}

// The phase every packet's ripples are drawn at, as an angle from 0 up to a whole turn. A photon's wave has a phase
// of its own that nothing can observe, so the pictures give every photon the one that keeps all the crests in step: a
// crest lies wherever the wave number times the path, less this angle, is a whole number of turns. It is worked out
// here, where numbers are exact enough to stay true after hours, and not in a shader
export function carrierTurn(apparatus: Apparatus, time: number): number {
  const turn = (angularFrequency(apparatus) * time) % (2 * Math.PI)
  return turn < 0 ? turn + 2 * Math.PI : turn
}
