import { collapseNarrowing, collapseWeight } from '../collapse.ts'
import {
  beamSpread,
  drawnWavelength,
  packetLength,
  slitFalloff,
  slitWidth,
  sourceFalloff,
  waveSpeed,
  type Apparatus,
} from '../experiment/bench.ts'
import { maxInFlight, packetAge, passes, type Photon } from '../experiment/simulation.ts'
import { packetLight, sourceWave } from '../experiment/wave.ts'

// The wave as the diagram draws it: arcs along its crests, round the source in front of the barrier and round each
// slit behind it, each as bright as the photons' light is there. The crests are the ones the scene's sheet draws, at
// the phase every packet shares, so overlapping packets share their arcs; and a photon's light fades about the point
// it is found at by the same window the scene's wave collapses through. Nothing here makes an object as it draws: the
// photons are copied into arrays made once, and the light is worked out from plain numbers

// How far a packet's light reaches either side of its middle, along its path, before it is too faint to draw: two and
// a half of its lengths, where its light is two thousandths of its middle's
export const packetReach = 2.5 * packetLength
// How faint a wave's light can be and still be drawn, against its strongest arc's
const faintest = 0.02
// The light at which an arc is drawn half as strongly as the strongest. Its brightness levels off for strong light,
// so the weak wave behind the slits shows beside the strong one in front of them
const halfLight = 0.12
// How strongly an arc is drawn at the most, as the opacity of its line
const strongest = 0.95

// The photons in flight as the plain numbers their light is worked out from in a frame, one place for each in every
// array, up to as many as can be in flight at once
export interface Packets {
  // How many places are filled
  count: number
  // How far each packet's middle has travelled from the source. A collapsing wave's has stopped
  travelled: Float64Array
  // How much each photon's light counts, before its window: 1 until it collapses, more as it collapses, then nothing
  weight: Float64Array
  // How narrow the window over each one's light is: 0 until it collapses
  narrowing: Float64Array
  // The point each one's wave collapses to, along the bench and across it: 0 until its fate is settled
  centreAlong: Float64Array
  centreAcross: Float64Array
  // Whether each one's wave carries on behind the barrier, as 1 or 0
  behind: Uint8Array
  // The least and the most any filled place has travelled, which bound the arcs that have light on them
  nearest: number
  farthest: number
}

// The arrays the photons in flight are copied into, made once for the diagram's life
export function createPackets(): Packets {
  return {
    count: 0,
    travelled: new Float64Array(maxInFlight),
    weight: new Float64Array(maxInFlight),
    narrowing: new Float64Array(maxInFlight),
    centreAlong: new Float64Array(maxInFlight),
    centreAcross: new Float64Array(maxInFlight),
    behind: new Uint8Array(maxInFlight),
    nearest: 0,
    farthest: 0,
  }
}

// A place the photon's fate has not settled yet is Infinity, which would turn the window's sum into nothing, so it is
// 0 instead: the window of a photon not yet found is open everywhere and doesn't read it
function settled(value: number): number {
  return Number.isFinite(value) ? value : 0
}

// Copies the photons in flight at a time on the bench's clock into the arrays, leaving out those whose waves have
// finished collapsing, as they have no light left to draw
export function fillPackets(packets: Packets, photons: readonly Photon[], time: number): void {
  let count = 0
  let nearest = Infinity
  let farthest = -Infinity
  for (let i = 0; i < photons.length && count < maxInFlight; i++) {
    const photon = photons[i]
    const weight = collapseWeight(photon, time)
    if (weight === 0) continue
    const travelled = waveSpeed * packetAge(photon, time)
    packets.travelled[count] = travelled
    packets.weight[count] = weight
    packets.narrowing[count] = collapseNarrowing(photon, time)
    packets.centreAlong[count] = settled(photon.collapseAlong)
    packets.centreAcross[count] = settled(photon.collapseAcross)
    packets.behind[count] = passes(photon) ? 1 : 0
    nearest = Math.min(nearest, travelled)
    farthest = Math.max(farthest, travelled)
    count++
  }
  packets.count = count
  packets.nearest = count > 0 ? nearest : 0
  packets.farthest = count > 0 ? farthest : 0
}

// The photons' light along a path through a point on the bench, before the wave's strength there is counted: each
// packet's light at that path, under the window its collapse narrows about the point it collapses to, added up over
// the photons, as the scene adds them. Behind the barrier only the photons whose waves pass it count. The window is
// measured in the bench's plane, which is the plane the diagram shows
export function packetsLight(packets: Packets, path: number, along: number, across: number, behind: boolean): number {
  let sum = 0
  for (let i = 0; i < packets.count; i++) {
    if (behind && packets.behind[i] === 0) continue
    const offset = path - packets.travelled[i]
    if (offset > packetReach || offset < -packetReach) continue
    let window = packets.weight[i]
    const narrowing = packets.narrowing[i]
    if (narrowing > 0) {
      const toAlong = along - packets.centreAlong[i]
      const toAcross = across - packets.centreAcross[i]
      window *= Math.exp(-(toAlong * toAlong + toAcross * toAcross) * narrowing)
    }
    sum += window * packetLight(path, packets.travelled[i])
  }
  return sum
}

// The first path, at or beyond this one, at which a crest lies: where the wave number times the path, less the turn
// every packet shares, is a whole number of turns. The next lies a wavelength beyond it
export function firstCrest(path: number, wavelength: number, turn: number): number {
  const shift = turn / (2 * Math.PI)
  return (Math.ceil(path / wavelength - shift) + shift) * wavelength
}

// The source's wave's strength at a point this far from the source, at this angle off the axis: the simulation's
// sourceWave, for a point given by its distance and its angle, which is how an arc round the source meets it. The two
// must be changed together
export function sourceStrength(reach: number, angle: number): number {
  const beam = Math.exp(-(angle * angle) / (2 * beamSpread * beamSpread))
  return beam / Math.sqrt(1 + reach / sourceFalloff)
}

// How a single slit spreads the light that passes through it, as the simulation's wave module has it
function sinc(x: number): number {
  return Math.abs(x) < 1e-6 ? 1 : Math.sin(x) / x
}

// What one slit's wave starts as, for an apparatus: as strong as the source's wave is at the slit, and spread by the
// slit's width for the light's wavelength. Worked out once for each bench, as it is the same for every arc
export interface SlitStart {
  // The source's wave's strength at either slit's centre
  strength: number
  // What the sine of an angle off a slit's axis is multiplied by to say how much of its light cancels that way
  spreadScale: number
}

// How one slit's wave starts, for an apparatus. The source is on the axis, so both slits start alike
export function slitStart(apparatus: Apparatus): SlitStart {
  return {
    strength: sourceWave(0, apparatus.slitSeparation / 2).strength,
    spreadScale: (Math.PI * slitWidth) / drawnWavelength(apparatus),
  }
}

// One slit's wave's strength at a point this far from the slit, at this angle off its axis: the simulation's
// slitWave, for a point given by its distance and its angle, which is how an arc round the slit meets it. It turns
// negative far off the slit's axis, where its light is faint. The two must be changed together
export function slitStrength(start: SlitStart, reach: number, angle: number): number {
  const sine = reach > 1e-6 ? Math.sin(angle) : 0
  return (start.strength * sinc(sine * start.spreadScale)) / Math.sqrt(1 + reach / slitFalloff)
}

// How strongly an arc is drawn where the photons' light is this, as the opacity of its line: from nothing for no
// light, levelling off for strong light, and nothing at all where it is too faint to be worth drawing
export function arcOpacity(light: number): number {
  const opacity = (strongest * light) / (light + halfLight * halfLight)
  return opacity < faintest ? 0 : opacity
}
