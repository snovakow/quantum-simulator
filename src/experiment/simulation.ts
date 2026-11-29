import {
  beamHalfHeight,
  distance,
  magnification,
  packetLength,
  pathToSlits,
  screenDistance,
  screenHalfHeight,
  screenHalfWidth,
  slitWidth,
  waveSpeed,
  type Apparatus,
} from './bench.ts'
import { bandBlur, interferencePattern, type Pattern } from './pattern.ts'
import { standardNormals, type Random } from './random.ts'
import type { Side } from './wave.ts'

// Every photon's life on the bench. Each leaves the source as a wave. With nothing watching the slits its wave goes
// through both, and it is found at one point of the screen, more often where the two waves reinforce. With the
// detector on its wave collapses at the slits, it is found at one or the other, and it flies on from there as a
// particle. Time and randomness are passed in, so one seed plays out the same way however long the steps are

// The most photons on the bench at once: one due to leave while this many are in flight never does
export const maxInFlight = 24
// How many hits the screen keeps; past that, each new one takes the oldest one's place
export const hitCapacity = 20000
// How many bins the screen's width is divided into, to count the hits across it
export const binCount = 90
// How far ahead of its middle a packet's front runs: three standard deviations, where its envelope has all but died
// away
export const frontLead = 3 * packetLength
// How long a wave takes to shrink to the point its photon is found at, in seconds
export const collapseTime = 0.18

// How the bench is being run: whether the detector is on, how fast the source fires, and the bench itself
export interface Settings {
  // Whether the detector at the slits is on
  detector: boolean
  // Photons leaving the source each second (the panel offers 0.5 to 6)
  rate: number
  // The bench they cross
  apparatus: Apparatus
}

// What has become of a photon's wave at the slits: nothing yet, it went through both unobserved, or the detector
// found the photon at one of them
export type Fate = 'undecided' | 'through' | 'measured'

// One photon, from leaving the source until it has landed and its wave has finished collapsing. Every time is in
// seconds on the simulation's clock. Until its fate is settled, when and where it collapses and lands are all Infinity
export interface Photon {
  // When it left the source
  emittedAt: number
  // Settled as its packet's front reaches the slits, by whether the detector is on just then
  fate: Fate
  // The slit it was found at, and 0 unless it was measured
  side: Side | 0
  // When its wave collapses: as its packet's middle reaches the slits if it is measured, and as it lands if not
  collapseAt: number
  // How far along the axis the point its wave collapses to is: at the barrier if it is measured, and at the screen
  // if not
  collapseAlong: number
  // How far across the bench that point is: within its slit if it is measured, and where it lands if not
  collapseAcross: number
  // When it lands on the screen
  landAt: number
  // How far across the screen it lands
  landAcross: number
  // How far above the axis it lands
  landHeight: number
  // Its own draws, taken as it leaves. This one is even from 0 to 1, and picks the slit a measured photon is found
  // at, or an unobserved one's place in the interference pattern
  chance: number
  // Even from 0 to 1: where across its slit's width a measured photon is found
  offset: number
  // Standard normal: a measured photon's small scatter as it lands
  scatter: number
  // Standard normal: how far above or below the axis it lands
  lift: number
}

// The hits on the screen, side by side in three arrays: hit i is at index i % hitCapacity of each
export interface Hits {
  // How far across the screen each landed
  across: Float32Array
  // How far above the axis each landed
  height: Float32Array
  // When each landed, on the simulation's clock
  at: Float32Array
}

// A number kept for each slit
export interface PerSlit {
  // The slit at negative across
  left: number
  // The slit at positive across
  right: number
}

// An interference pattern that has been worked out, kept for as long as the bench stays as it is
export interface KeptPattern {
  // The bench it was worked out for, as a copy of its measurements
  apparatus: Apparatus
  // Where unobserved photons land on that bench
  pattern: Pattern
}

// The bench's whole state: a plain object that step and its companions change in place, and that the views read
export interface Simulation {
  // The simulation's clock, in seconds, which runs only as step is called
  time: number
  // The photons in flight, in the order they left
  photons: Photon[]
  // Where and when photons have landed on the screen
  hits: Hits
  // How many hits have been written since the screen was last wiped. Past hitCapacity, the newest have overwritten
  // the oldest
  written: number
  // How many hits have landed in each bin across the screen, from its left edge to its right
  bins: Uint32Array
  // How many photons have left the source, flown or fired, since the bench was last restarted
  emitted: number
  // How many have landed since the screen was last wiped
  landed: number
  // How many the detector has found at each slit since the screen was last wiped
  found: PerSlit
  // When each slit last had one found at it, which is what its detector's lamp flashes from; -Infinity before any
  foundAt: PerSlit
  // Goes up each time the screen is wiped, so a view that keeps its own copy of the hits knows to start it again
  wipes: number
  // When the next photon is due to leave the source
  nextDeparture: number
  // The interference pattern last worked out, kept so that it is tabulated once for each setting of the bench and
  // not once for each photon; null until an unobserved photon needs one
  interference: KeptPattern | null
}

// A number, held to no less than one bound and no more than another
function clamp(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most)
}

// A bench with nothing on it yet: its clock at 0, its screen empty, and its first photon due at once
export function createSimulation(): Simulation {
  return {
    time: 0,
    photons: [],
    hits: {
      across: new Float32Array(hitCapacity),
      height: new Float32Array(hitCapacity),
      at: new Float32Array(hitCapacity),
    },
    written: 0,
    bins: new Uint32Array(binCount),
    emitted: 0,
    landed: 0,
    found: { left: 0, right: 0 },
    foundAt: { left: -Infinity, right: -Infinity },
    wipes: 0,
    nextDeparture: 0,
    interference: null,
  }
}

// The bin a point across the screen falls in, counted from the screen's left edge
export function binAt(across: number): number {
  const bin = Math.floor(((across + screenHalfWidth) / (2 * screenHalfWidth)) * binCount)
  return clamp(bin, 0, binCount - 1)
}

// A photon as it leaves the source, its fate not yet settled. Its four draws are taken here, in this order, and no
// other is ever taken for it: so one seed gives the same photons whatever the frame rate, and whenever the detector is
// switched
function createPhoton(emittedAt: number, random: Random): Photon {
  const chance = random()
  const offset = random()
  const [scatter, lift] = standardNormals(random)
  return {
    emittedAt,
    fate: 'undecided',
    side: 0,
    collapseAt: Infinity,
    collapseAlong: Infinity,
    collapseAcross: Infinity,
    landAt: Infinity,
    landAcross: Infinity,
    landHeight: Infinity,
    chance,
    offset,
    scatter,
    lift,
  }
}

// The interference pattern for an apparatus: the one last worked out if the bench is as it was then, and a new one
// if it has changed
function patternFor(simulation: Simulation, apparatus: Apparatus): Pattern {
  const kept = simulation.interference
  if (
    kept &&
    kept.apparatus.slitSeparation === apparatus.slitSeparation &&
    kept.apparatus.wavelength === apparatus.wavelength
  ) {
    return kept.pattern
  }
  const pattern = interferencePattern(apparatus)
  // The bench is compared by its measurements and kept as a copy, since the caller may go on to change its own
  simulation.interference = {
    apparatus: { slitSeparation: apparatus.slitSeparation, wavelength: apparatus.wavelength },
    pattern,
  }
  return pattern
}

// Settles a photon's fate by whether the detector is on, and with it when and where its wave collapses and it lands
function settle(simulation: Simulation, settings: Settings, photon: Photon): void {
  const { apparatus } = settings
  const toSlits = pathToSlits(apparatus)
  if (settings.detector) {
    // Found at one slit or the other, as likely either, at a point across its width. The wave collapses there as the
    // packet's middle arrives
    const side = photon.chance < 0.5 ? -1 : 1
    photon.fate = 'measured'
    photon.side = side
    photon.collapseAt = photon.emittedAt + toSlits / waveSpeed
    photon.collapseAlong = 0
    photon.collapseAcross = (side * apparatus.slitSeparation) / 2 + (photon.offset - 0.5) * slitWidth
    // From there it is a particle on the straight line from the source through that point, with a small scatter as
    // it lands. A real photon would still spread out from the slit it was found at, by diffraction; the bench shows
    // the plainer picture on purpose, in which the two slits throw their own image on the screen
    const straight = photon.collapseAcross * magnification + photon.scatter * bandBlur
    photon.landAcross = clamp(straight, -screenHalfWidth, screenHalfWidth)
    photon.landAt = photon.collapseAt + distance(screenDistance, photon.landAcross - photon.collapseAcross) / waveSpeed
  } else {
    // Unobserved, its wave goes through both slits and stays a wave until the screen, where the photon is found at a
    // point drawn from the interference pattern. It arrives when the middle of the two slits' waves does
    photon.fate = 'through'
    photon.landAcross = patternFor(simulation, apparatus).quantile(photon.chance)
    const leftReach = distance(screenDistance, photon.landAcross + apparatus.slitSeparation / 2)
    const rightReach = distance(screenDistance, photon.landAcross - apparatus.slitSeparation / 2)
    photon.landAt = photon.emittedAt + (toSlits + (leftReach + rightReach) / 2) / waveSpeed
    photon.collapseAt = photon.landAt
    photon.collapseAlong = screenDistance
    photon.collapseAcross = photon.landAcross
  }
  photon.landHeight = clamp(photon.lift * beamHalfHeight, -screenHalfHeight, screenHalfHeight)
}

// Counts a photon found at a slit, and notes when
function countFound(simulation: Simulation, side: Side | 0, at: number): void {
  if (side === -1) {
    simulation.found.left++
    simulation.foundAt.left = at
  } else if (side === 1) {
    simulation.found.right++
    simulation.foundAt.right = at
  }
}

// Lands a photon on the screen: writes its hit, over the oldest one once the screen is full, and counts it in its bin
function land(simulation: Simulation, across: number, height: number, at: number): void {
  const index = simulation.written % hitCapacity
  simulation.hits.across[index] = across
  simulation.hits.height[index] = height
  simulation.hits.at[index] = at
  simulation.written++
  simulation.bins[binAt(across)]++
  simulation.landed++
}

// The photon that lands soonest after one moment and no later than another, as its place in the list, or -1 if none
// lands between them
function nextLanding(photons: Photon[], after: number, until: number): number {
  let soonest = -1
  for (let i = 0; i < photons.length; i++) {
    const { landAt } = photons[i]
    if (landAt > after && landAt <= until && (soonest < 0 || landAt < photons[soonest].landAt)) soonest = i
  }
  return soonest
}

// Carries the bench on from its clock's time to a later one. Each photon whose packet's front has reached the slits
// has its fate settled; each measured one whose wave collapsed in that time is counted at its slit; each that reached
// the screen in it lands; and each whose life is over is dropped. A photon's times all come after the moment it left,
// so each falls in the span of exactly one call
function advance(simulation: Simulation, settings: Settings, to: number): void {
  const { photons } = simulation
  const from = simulation.time
  // How long after it leaves a packet's front reaches the slits
  const frontArrival = (pathToSlits(settings.apparatus) - frontLead) / waveSpeed
  for (let i = 0; i < photons.length; i++) {
    const photon = photons[i]
    if (photon.fate === 'undecided' && photon.emittedAt + frontArrival <= to) settle(simulation, settings, photon)
    if (photon.fate === 'measured' && photon.collapseAt > from && photon.collapseAt <= to) {
      countFound(simulation, photon.side, photon.collapseAt)
    }
  }
  // Hits are written in the order the photons land, whichever left first, so the screen fills the same way however
  // long the steps are. The next to land is found as its place in the list, not as its landing time: V8 hands a time
  // back from the search as a new number on its heap, on every step, and a place as nothing new
  let next = nextLanding(photons, from, to)
  while (next >= 0) {
    const landing = photons[next].landAt
    // Any others that arrive at the very same moment land with it, in the order they left
    for (let i = 0; i < photons.length; i++) {
      const photon = photons[i]
      if (photon.landAt === landing) land(simulation, photon.landAcross, photon.landHeight, landing)
    }
    next = nextLanding(photons, landing, to)
  }
  // A photon is dropped once it has landed and its wave has finished collapsing. The rest close up in the order they
  // left, in place, so no new list is made
  let kept = 0
  for (let i = 0; i < photons.length; i++) {
    const photon = photons[i]
    if (photon.landAt <= to && photon.collapseAt + collapseTime <= to) continue
    photons[kept] = photon
    kept++
  }
  photons.length = kept
  simulation.time = to
}

// Advances the bench by this many seconds: photons leave the source, have their fates settled at the slits, land and
// are dropped as their times come. It makes no object except a photon as one leaves, and the interference pattern
// when the bench has changed, so it can run every frame
export function step(simulation: Simulation, settings: Settings, delta: number, random: Random): void {
  // In no time nothing changes, and the clock never runs backwards. Nor does it run on for ever in one step
  if (!(delta > 0) || delta === Infinity) return
  const until = simulation.time + delta
  // A rate without end would have photons leave with no time between them, and no step would ever finish
  if (settings.rate > 0 && settings.rate < Infinity) {
    const period = 1 / settings.rate
    // The next photon is due no earlier than now, and no later than one period from now: a rate just raised doesn't
    // wait out the longer gap of the rate before it
    simulation.nextDeparture = clamp(simulation.nextDeparture, simulation.time, simulation.time + period)
    while (simulation.nextDeparture <= until) {
      // The bench is carried on to the moment each photon is due, so that it leaves then and not at the end of the
      // step, and finds in flight just the photons that are. So the frame rate changes nothing
      advance(simulation, settings, simulation.nextDeparture)
      if (simulation.photons.length < maxInFlight) {
        simulation.photons.push(createPhoton(simulation.time, random))
        simulation.emitted++
      }
      simulation.nextDeparture += period
    }
  }
  advance(simulation, settings, until)
}

// Lands this many more photons at once, now, without flying them: the way to skip ahead to a well-filled screen. Each
// takes a flown photon's four draws and lands as its fate says, measured if the detector is on, and is counted as one
// that left and landed
export function fire(simulation: Simulation, settings: Settings, count: number, random: Random): void {
  for (let i = 0; i < count; i++) {
    const photon = createPhoton(simulation.time, random)
    settle(simulation, settings, photon)
    if (photon.fate === 'measured') countFound(simulation, photon.side, simulation.time)
    land(simulation, photon.landAcross, photon.landHeight, simulation.time)
    simulation.emitted++
  }
}

// Clears the screen: its hits, its bins and the counts of what landed and what was found. Photons in flight carry on
export function wipe(simulation: Simulation): void {
  simulation.hits.across.fill(0)
  simulation.hits.height.fill(0)
  simulation.hits.at.fill(0)
  simulation.written = 0
  simulation.bins.fill(0)
  simulation.landed = 0
  simulation.found.left = 0
  simulation.found.right = 0
  simulation.wipes++
}

// Starts the bench again, as the app does when the apparatus changes: the screen is wiped, the photons in flight are
// dropped, and the next one leaves at once
export function restart(simulation: Simulation): void {
  wipe(simulation)
  simulation.photons.length = 0
  simulation.emitted = 0
  simulation.nextDeparture = simulation.time
}

// How long a photon's wave has been travelling at a time. A wave's clock stops when it collapses
export function packetAge(photon: Photon, time: number): number {
  return Math.min(time, photon.collapseAt) - photon.emittedAt
}

// How far a photon's wave has shrunk to the point it is found at: 0 until it collapses, rising to 1 over the collapse
// time
export function collapseShare(photon: Photon, time: number): number {
  return clamp((time - photon.collapseAt) / collapseTime, 0, 1)
}

// Whether a photon's wave carries on behind the barrier: a measured one's ends at the slits
export function passes(photon: Photon): boolean {
  return photon.fate !== 'measured'
}

// Whether a measured photon is flying to the screen as a particle at a time: from when its wave collapses at its slit
// until it lands
export function particleFlying(photon: Photon, time: number): boolean {
  return photon.fate === 'measured' && time >= photon.collapseAt && time < photon.landAt
}

// How far a measured photon's particle has flown at a time, from 0 at its slit to 1 on the screen
function flightShare(photon: Photon, time: number): number {
  return clamp((time - photon.collapseAt) / (photon.landAt - photon.collapseAt), 0, 1)
}

// The number this share of the way from one to another, weighed so that it is exactly the first at 0 and exactly the
// second at 1
function between(from: number, to: number, share: number): number {
  return from * (1 - share) + to * share
}

// Where a measured photon's particle is at a time, along the axis: on the straight line from the point in its slit
// where its wave collapsed to the point on the screen where it lands, waiting at the first before its flight and
// resting at the second after. A photon that isn't measured has no flight, and is where its wave collapses: on the
// screen if it went through unobserved, and Infinity, which is nowhere, until its fate is settled
export function particleAlong(photon: Photon, time: number): number {
  if (photon.fate !== 'measured') return photon.collapseAlong
  return between(photon.collapseAlong, screenDistance, flightShare(photon, time))
}

// The same particle's place across the bench
export function particleAcross(photon: Photon, time: number): number {
  if (photon.fate !== 'measured') return photon.collapseAcross
  return between(photon.collapseAcross, photon.landAcross, flightShare(photon, time))
}

// The same particle's height above the axis. Its line began at the source, on the axis, so in its slit it is nearer
// the axis than where it lands, by as much as the slits' image is magnified
export function particleHeight(photon: Photon, time: number): number {
  if (photon.fate !== 'measured') return photon.landHeight
  return between(photon.landHeight / magnification, photon.landHeight, flightShare(photon, time))
}
