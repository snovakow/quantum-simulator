import { abs, atan, cos, exp, float, length, max, pow, select, sin, smoothstep, sqrt, vec2, vec3 } from 'three/tsl'
import { type Node } from 'three/webgpu'
import {
  beamHalfHeight,
  beamSpread,
  packetLength,
  slitFalloff,
  sourceDistance,
  sourceFalloff,
} from '../experiment/bench.ts'
import { maxInFlight } from '../experiment/simulation.ts'
import { type Side } from '../experiment/wave.ts'
import { benchUniforms, packetCentres, packetRows, rippleTurn } from './light.ts'
import {
  blurFrom,
  blurTo,
  crestAverage,
  crestSharpness,
  edgeFade,
  halfLight,
  sheetBrightness,
  standingBrightness,
  troughLight,
} from './waveShape.ts'

// The wave as TSL nodes, for the shaders that draw it. sinc, sourceWave, slitWave, packetLight, overlap and lightAt
// are the twins of the functions of those names in the simulation's wave module, rowWeight of the packets module's,
// and heightProfile and the shaping functions at the end of waveShape's. Each must be changed with its twin: the wave
// drawn from these nodes sends its bright beams to where the simulation lands its photons only while the two match.
// Where the simulation's functions take the bench as an apparatus, these take it from the uniforms the panel's
// apparatus sets

// The bench's measurements the wave is drawn with, as the uniforms the panel's apparatus sets
const { halfSeparation, pathToSlits, slitStrength, spreadScale, waveNumber } = benchUniforms

// A point on the bench, as nodes: across the bench, along it, and its height above the beam's axis
export interface BenchPoint {
  across: Node<'float'>
  along: Node<'float'>
  height: Node<'float'>
}

// One part of the wave at a point, the source's or one slit's
interface WavePart {
  // How strong it is there, before its packets' envelopes are counted. Far off a slit's own axis it is negative, the
  // wave there being turned over
  strength: Node<'float'>
  // The path it has travelled from the source to reach the point
  path: Node<'float'>
}

// The light of the photons in flight at a point, and the ripples it is drawn with there
export interface WaveLight {
  // Each photon's light, the squared size of its wave, added up over the photons
  light: Node<'float'>
  // The cosine of the ripples' phase: 1 on a crest and -1 in a trough
  cosine: Node<'float'>
  // The paths the ripples are spaced along. How many wavelengths of them a pixel spans says how crowded they are there
  paths: Node<'float'>[]
}

// How a single slit spreads the light that passes through it: 1 straight ahead, falling away to the sides, and
// negative past the angle where the light from across its width cancels
function sinc(x: Node<'float'>): Node<'float'> {
  const small = abs(x).lessThan(1e-6)
  // A shader works out both of a choice's answers, so the divisor is kept from zero where the other one is taken
  return select(small, float(1), sin(x).div(select(small, float(1), x)))
}

// The source's wave in front of the barrier: a circular wave in a forward beam, weakening with distance
function sourceWave(along: Node<'float'>, across: Node<'float'>): WavePart {
  const forward = along.add(sourceDistance)
  const path = length(vec2(forward, across))
  // At the source itself a shader's arc tangent is undefined, where the simulation's is 0
  const angle = select(path.greaterThan(1e-6), atan(abs(across), forward), float(0))
  const beam = exp(angle.mul(angle).div(-2 * beamSpread * beamSpread))
  return { strength: beam.div(sqrt(path.div(sourceFalloff).add(1))), path }
}

// One slit's wave behind the barrier: a circular wave from the slit's centre, spread by the slit's width as a single
// slit diffracts it, and as strong at the slit as the source's wave is there
function slitWave(side: Side, along: Node<'float'>, across: Node<'float'>): WavePart {
  const slit = halfSeparation.mul(side)
  const offset = across.sub(slit)
  const reach = length(vec2(along, offset))
  // The sine of the angle off the slit's own axis, which at the slit itself is no angle at all
  const sine = select(reach.greaterThan(1e-6), offset.div(max(reach, 1e-6)), float(0))
  const spread = sinc(sine.mul(spreadScale))
  const atSlit = slitStrength
  return { strength: atSlit.mul(spread).div(sqrt(reach.div(slitFalloff).add(1))), path: pathToSlits.add(reach) }
}

// How much of a packet's light is at a point this far along the wave's path once the packet's middle has travelled
// this far from the source: its envelope squared, 1 at the packet's middle
function packetLight(path: Node<'float'>, travelled: Node<'float'>): Node<'float'> {
  const offset = path.sub(travelled)
  return exp(offset.mul(offset).div(-(packetLength * packetLength)))
}

// How much one packet's two halves, the left slit's and the right's, still overlap where their paths differ by this
// much
function overlap(difference: Node<'float'>): Node<'float'> {
  return exp(difference.mul(difference).div(-4 * packetLength * packetLength))
}

// How much the light of the photon in a row of the packets' table counts at a point: its weight, under the window its
// collapse narrows about the point it collapses to, the distance to which is taken in height as well
function rowWeight(i: number, point: BenchPoint): Node<'float'> {
  const row = packetRows.element(i)
  const away = vec3(point.across, point.along, point.height).sub(packetCentres.element(i).xyz)
  return row.z.mul(exp(away.dot(away).mul(row.w).negate()))
}

// The sum of a number over every row of the packets' table, written out row by row as the shader is built. A loop in
// the shader over the table is several times slower where a pixel works the sum out many times over, and a loop
// written outside a shader function draws nothing at all
function overRows(term: (i: number) => Node<'float'>): Node<'float'> {
  let sum = term(0)
  for (let i = 1; i < maxInFlight; i++) sum = sum.add(term(i))
  return sum
}

// How the beam's light is spread in height, above and below the axis
function heightProfile(height: Node<'float'>): Node<'float'> {
  return exp(height.mul(height).div(-2 * beamHalfHeight * beamHalfHeight))
}

// The light of every photon in flight at a point on the bench: the simulation's lightAt for each photon, as its row
// weighs it, added up over the photons. Each photon interferes only with itself, so the photons add their light and
// never their waves. In front of the barrier the light is the source's wave's, and behind it the two slits' with the
// interference between them: whoever asks about a point knows which side it is on. The ripples are drawn at the phase
// every packet shares, each slit's as large as its own share of the light, and added as the simulation adds the two
// slits' waves
export function lightAt(point: BenchPoint, behind: boolean): WaveLight {
  const travelled = Array.from({ length: maxInFlight }, (_, i) => packetRows.element(i).x)
  const weights = Array.from({ length: maxInFlight }, (_, i) => rowWeight(i, point))
  if (!behind) {
    const source = sourceWave(point.along, point.across)
    const packets = overRows((i) => weights[i].mul(packetLight(source.path, travelled[i])))
    const light = source.strength.mul(source.strength).mul(packets)
    const cosine = cos(waveNumber.mul(source.path).sub(rippleTurn))
    return { light, cosine, paths: [source.path] }
  }
  const left = slitWave(-1, point.along, point.across)
  const right = slitWave(1, point.along, point.across)
  const difference = left.path.sub(right.path)
  const interference = overlap(difference).mul(cos(waveNumber.mul(difference)))
  const middle = left.path.add(right.path).div(2)
  // Only the photons that pass the barrier have light behind it
  const passing = weights.map((weight, i) => packetRows.element(i).y.mul(weight))
  const leftPackets = overRows((i) => passing[i].mul(packetLight(left.path, travelled[i])))
  const rightPackets = overRows((i) => passing[i].mul(packetLight(right.path, travelled[i])))
  const middlePackets = overRows((i) => passing[i].mul(packetLight(middle, travelled[i])))
  const light = left.strength
    .mul(left.strength)
    .mul(leftPackets)
    .add(right.strength.mul(right.strength).mul(rightPackets))
    .add(left.strength.mul(right.strength).mul(2).mul(interference).mul(middlePackets))
  const leftPhase = waveNumber.mul(left.path).sub(rippleTurn)
  const rightPhase = waveNumber.mul(right.path).sub(rippleTurn)
  const ripple = vec2(cos(leftPhase), sin(leftPhase))
    .mul(left.strength.mul(sqrt(leftPackets)))
    .add(vec2(cos(rightPhase), sin(rightPhase)).mul(right.strength.mul(sqrt(rightPackets))))
  // The light is never less than nothing, but for rounding
  return {
    light: max(light, 0),
    cosine: ripple.x.div(max(length(ripple), 1e-6)),
    paths: [left.path, right.path],
  }
}

// How brightly the wave glows for its light
function glow(light: Node<'float'>): Node<'float'> {
  return light.div(light.add(halfLight * halfLight))
}

// A crest's line of light, for the cosine of the wave's phase
function crestLight(cosine: Node<'float'>): Node<'float'> {
  return pow(max(cosine.add(1).div(2), 0), crestSharpness)
}

// The light of the ripples at a point, as a share of the wave's glow, for how many wavelengths the pixel spans
function rippleLight(cosine: Node<'float'>, span: Node<'float'>): Node<'float'> {
  const crest = crestLight(cosine)
  const lines = crest.add(float(crestAverage).sub(crest).mul(smoothstep(blurFrom, blurTo, span)))
  return lines.mul(1 - troughLight).add(troughLight)
}

// How much of a sheet's light is left this far across the bench, for a sheet reaching this far either side of the axis
function edgeLight(across: Node<'float'>, halfWidth: number): Node<'float'> {
  return smoothstep(halfWidth - edgeFade, halfWidth, abs(across)).oneMinus()
}

// How brightly the sheet in the beam's plane shines at a point, against the light's own colour
export function sheetLight(
  light: Node<'float'>,
  cosine: Node<'float'>,
  span: Node<'float'>,
  across: Node<'float'>,
  halfWidth: number,
): Node<'float'> {
  return glow(light).mul(rippleLight(cosine, span)).mul(edgeLight(across, halfWidth)).mul(sheetBrightness)
}

// How brightly the light standing in the slits and on the screen shines at a point this high above the axis, against
// the light's own colour: the wave's glow, spread in height by the beam's profile
export function standingLight(light: Node<'float'>, height: Node<'float'>): Node<'float'> {
  return glow(light).mul(heightProfile(height)).mul(standingBrightness)
}
