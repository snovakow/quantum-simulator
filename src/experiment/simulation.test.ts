import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  beamHalfHeight,
  defaultApparatus,
  magnification,
  packetLength,
  pathToSlits,
  screenDistance,
  screenHalfHeight,
  screenHalfWidth,
  slitWidth,
  sourceDistance,
  waveSpeed,
  type Apparatus,
} from './bench.ts'
import { bandBlur, bandCentre, bandDensity, bandHalfWidth, interferencePattern } from './pattern.ts'
import { mulberry32, standardNormals, type Random } from './random.ts'
import {
  binAt,
  binCount,
  collapseShare,
  collapseTime,
  createSimulation,
  fire,
  frontLead,
  hitCapacity,
  maxInFlight,
  packetAge,
  particleAcross,
  particleAlong,
  particleFlying,
  particleHeight,
  passes,
  restart,
  step,
  wipe,
  type Photon,
  type Settings,
  type Simulation,
} from './simulation.ts'
import { screenIntensity } from './wave.ts'

// How a test runs its bench: the one the app opens with, unwatched, at the fastest rate the panel offers, unless it
// says otherwise
function settings(overrides: Partial<Settings> = {}): Settings {
  return { detector: false, rate: 6, apparatus: defaultApparatus, ...overrides }
}

// Steps a bench on through this many seconds, at this many steps a second
function run(simulation: Simulation, during: Settings, seconds: number, stepsASecond: number, random: Random): void {
  const steps = Math.round(seconds * stepsASecond)
  for (let i = 0; i < steps; i++) step(simulation, during, 1 / stepsASecond, random)
}

// A bench with one photon on it whose fate has been settled
interface Settled {
  // The bench, a second after the photon left
  simulation: Simulation
  // The photon, the only one in flight
  photon: Photon
  // Steps the bench on by this many seconds, with the settings and the generator it has been stepped with so far
  carryOn: (seconds: number) => void
}

// Steps a new bench through its first second, in which its first photon leaves and has its fate settled. At a photon
// every two seconds, that one has the bench to itself until the next leaves at 2
function settled(detector: boolean, seed: number): Settled {
  const simulation = createSimulation()
  const random = mulberry32(seed)
  const during = settings({ detector, rate: 0.5 })
  step(simulation, during, 1, random)
  return { simulation, photon: simulation.photons[0], carryOn: (seconds) => step(simulation, during, seconds, random) }
}

// How long after it leaves a packet's front reaches the slits, and its middle
const frontArrival = (pathToSlits(defaultApparatus) - frontLead) / waveSpeed
const middleArrival = pathToSlits(defaultApparatus) / waveSpeed

// The first dark fringe right of the axis: where the screen stops getting darker
function firstDarkFringe(apparatus: Apparatus): number {
  let across = 0
  while (screenIntensity(apparatus, across + 0.001) < screenIntensity(apparatus, across)) across += 0.001
  return across
}

// How many hits the bins hold between them
const total = (counts: Uint32Array) => counts.reduce((sum, count) => sum + count, 0)

// Checks that two benches stepped through the same time in steps of different lengths have come to the same state:
// the same photons left, were found, landed in the same order at the same points, and are still in flight
function assertSame(actual: Simulation, expected: Simulation): void {
  assert.equal(actual.emitted, expected.emitted)
  assert.equal(actual.landed, expected.landed)
  assert.equal(actual.written, expected.written)
  assert.deepEqual(actual.found, expected.found)
  assert.deepEqual(actual.foundAt, expected.foundAt)
  assert.deepEqual(actual.bins, expected.bins)
  assert.deepEqual(actual.hits.across.subarray(0, actual.written), expected.hits.across.subarray(0, expected.written))
  assert.deepEqual(actual.hits.height.subarray(0, actual.written), expected.hits.height.subarray(0, expected.written))
  assert.deepEqual(actual.hits.at.subarray(0, actual.written), expected.hits.at.subarray(0, expected.written))
  assert.deepEqual(actual.photons, expected.photons)
}

void test('the simulation keeps its limits and its timings', () => {
  // Room for 24 photons in flight and 20,000 hits on the screen, counted in 90 bins
  assert.equal(maxInFlight, 24)
  assert.equal(hitCapacity, 20000)
  assert.equal(binCount, 90)
  // The front of a packet runs three of its lengths ahead of its middle, and a wave takes 0.18 seconds to collapse
  assert.equal(frontLead, 3 * packetLength)
  assert.equal(collapseTime, 0.18)
})

void test('the bins divide the screen evenly from edge to edge', () => {
  assert.equal(binAt(-screenHalfWidth), 0)
  assert.equal(binAt(screenHalfWidth), binCount - 1)
  // The axis is where the two middle bins meet
  assert.equal(binAt(-0.001), binCount / 2 - 1)
  assert.equal(binAt(0), binCount / 2)
  // Each bin is a tenth of a unit wide
  assert.equal(binAt(1.234), binCount / 2 + 12)
  assert.equal(binAt(-100), 0)
  assert.equal(binAt(100), binCount - 1)
})

void test('a new bench is empty, and in no time nothing changes', () => {
  const simulation = createSimulation()
  const seeded = mulberry32(20)
  let draws = 0
  const random: Random = () => {
    draws++
    return seeded()
  }
  step(simulation, settings(), 0, random)
  assert.equal(draws, 0)
  assert.equal(simulation.time, 0)
  assert.equal(simulation.photons.length, 0)
  assert.equal(simulation.emitted, 0)
  assert.equal(simulation.written, 0)
  assert.equal(simulation.hits.across.length, hitCapacity)
  assert.equal(simulation.bins.length, binCount)
  assert.deepEqual(simulation.foundAt, { left: -Infinity, right: -Infinity })
  // Nor partway through a run, with photons in flight and on the screen
  run(simulation, settings(), 5, 60, random)
  const picture = () =>
    JSON.stringify([
      simulation.time,
      simulation.photons,
      simulation.written,
      simulation.emitted,
      simulation.landed,
      simulation.nextDeparture,
      Array.from(simulation.bins),
    ])
  const before = picture()
  const drawn = draws
  assert.ok(simulation.photons.length > 0 && simulation.landed > 0)
  // In no time, in less than none, in a time that is no number and in one without end: the clock never runs
  // backwards, and never runs away
  for (const delta of [0, -1, NaN, Infinity]) {
    step(simulation, settings(), delta, random)
    assert.equal(picture(), before, `a step of ${delta}`)
  }
  // Four draws for each photon that has left, and none for a step of no time
  assert.equal(drawn, 4 * simulation.emitted)
  assert.equal(draws, drawn)
})

void test('at a rate without end no photon leaves, and the step still finishes', () => {
  const simulation = createSimulation()
  step(simulation, settings({ rate: Infinity }), 0.5, mulberry32(3))
  assert.equal(simulation.time, 0.5)
  assert.equal(simulation.emitted, 0)
  assert.equal(simulation.photons.length, 0)
})

void test('a photon takes its four draws as it leaves: its chance, its offset, then its scatter and its lift', () => {
  const simulation = createSimulation()
  // At four a second, photons leave at 0 and at a quarter of a second
  step(simulation, settings({ rate: 4 }), 0.3, mulberry32(5))
  assert.equal(simulation.photons.length, 2)
  // The same seed drawn from again, in that order, gives each photon its own four and nothing between them
  const replay = mulberry32(5)
  for (const photon of simulation.photons) {
    assert.equal(photon.chance, replay())
    assert.equal(photon.offset, replay())
    assert.deepEqual([photon.scatter, photon.lift], standardNormals(replay))
  }
})

void test('the bench is changed in place, and never given a new list of photons or a new screen', () => {
  const simulation = createSimulation()
  const random = mulberry32(27)
  const { photons, hits, bins, found, foundAt } = simulation
  const { across, height, at } = hits
  // Ten seconds in which photons leave, are found, land and are dropped; then a burst, a wipe and a restart
  run(simulation, settings({ detector: true }), 10, 60, random)
  assert.ok(simulation.landed > 0 && simulation.photons.length > 0)
  fire(simulation, settings(), 100, random)
  wipe(simulation)
  run(simulation, settings(), 1, 60, random)
  restart(simulation)
  run(simulation, settings(), 1, 60, random)
  // The very objects it was made with, not others like them
  assert.equal(simulation.photons, photons)
  assert.equal(simulation.hits, hits)
  assert.equal(simulation.hits.across, across)
  assert.equal(simulation.hits.height, height)
  assert.equal(simulation.hits.at, at)
  assert.equal(simulation.bins, bins)
  assert.equal(simulation.found, found)
  assert.equal(simulation.foundAt, foundAt)
})

void test('photons leave at the moments they are due, however long the step', () => {
  const simulation = createSimulation()
  const random = mulberry32(21)
  // One step of 0.9 seconds at two a second: photons were due at 0 and at 0.5, and the first leaves at once
  step(simulation, settings({ rate: 2 }), 0.9, random)
  assert.deepEqual(
    simulation.photons.map((photon) => photon.emittedAt),
    [0, 0.5],
  )
  assert.equal(simulation.emitted, 2)
  assert.equal(simulation.time, 0.9)
})

void test('a rate just raised brings the next photon in to its own period from now', () => {
  const simulation = createSimulation()
  const random = mulberry32(22)
  const left = () => simulation.photons.map((photon) => photon.emittedAt)
  // At one every two seconds, the first leaves at once and the next is due at 2
  step(simulation, settings({ rate: 0.5 }), 0.25, random)
  assert.deepEqual(left(), [0])
  // Raised to four a second at 0.25, the next is due a quarter of a second on, and then every quarter
  step(simulation, settings({ rate: 4 }), 0.625, random)
  assert.deepEqual(left(), [0, 0.5, 0.75])
  // Lowered again, the one already due at 1 still leaves then, and the next two seconds after it
  step(simulation, settings({ rate: 0.5 }), 0.25, random)
  assert.deepEqual(left(), [0, 0.5, 0.75, 1])
  step(simulation, settings({ rate: 0.5 }), 1.5, random)
  assert.deepEqual(left(), [0, 0.5, 0.75, 1])
  assert.equal(simulation.nextDeparture, 3)
})

void test('no photon leaves while the rate is nothing, and one leaves at once when it is raised', () => {
  const simulation = createSimulation()
  const random = mulberry32(23)
  step(simulation, settings({ rate: 0 }), 5, random)
  assert.equal(simulation.emitted, 0)
  assert.equal(simulation.time, 5)
  step(simulation, settings({ rate: 2 }), 0.25, random)
  assert.deepEqual(
    simulation.photons.map((photon) => photon.emittedAt),
    [5],
  )
})

void test('with the detector off every photon goes through both slits, and the screen fills with fringes', () => {
  const simulation = createSimulation()
  const random = mulberry32(1)
  // Five minutes at six a second: about 1,800 photons
  for (let i = 0; i < 6000; i++) {
    step(simulation, settings(), 0.05, random)
    for (const photon of simulation.photons) {
      assert.ok(photon.fate !== 'measured' && photon.side === 0 && passes(photon))
    }
  }
  assert.ok(simulation.landed > 1700, `${simulation.landed} landed`)
  assert.deepEqual(simulation.found, { left: 0, right: 0 })
  assert.deepEqual(simulation.foundAt, { left: -Infinity, right: -Infinity })
  assert.equal(simulation.written, simulation.landed)
  assert.equal(total(simulation.bins), simulation.landed)
  let last = 0
  for (let i = 0; i < simulation.written; i++) {
    assert.ok(Math.abs(simulation.hits.across[i]) <= screenHalfWidth)
    assert.ok(Math.abs(simulation.hits.height[i]) <= screenHalfHeight)
    // In the order they landed
    assert.ok(simulation.hits.at[i] >= last && simulation.hits.at[i] <= simulation.time)
    last = simulation.hits.at[i]
  }
  // By the pattern's own density, 3.5% of the photons land in each of the two bins that meet at the axis, about 62
  // of these, and 0.05% in the bin the first dark fringe lies in, about 1
  const dark = simulation.bins[binAt(firstDarkFringe(defaultApparatus))]
  const beside = [simulation.bins[binAt(-0.001)], simulation.bins[binAt(0)]]
  for (const bright of beside) assert.ok(bright > 40 && bright > 10 * dark, `${bright} by the axis, ${dark} dark`)
  // And the same on the other side of the axis
  const mirrored = simulation.bins[binAt(-firstDarkFringe(defaultApparatus))]
  for (const bright of beside) assert.ok(bright > 10 * mirrored, `${bright} by the axis, ${mirrored} dark`)
})

void test('with the detector on every photon lands in one of two bands, about half found at each slit', () => {
  const simulation = createSimulation()
  const random = mulberry32(2)
  const watched = settings({ detector: true })
  for (let i = 0; i < 6000; i++) {
    step(simulation, watched, 0.05, random)
    for (const photon of simulation.photons) {
      if (photon.fate === 'undecided') continue
      assert.ok(photon.fate === 'measured' && photon.side !== 0 && !passes(photon))
    }
  }
  assert.ok(simulation.landed > 1700, `${simulation.landed} landed`)
  assert.equal(total(simulation.bins), simulation.landed)
  // A band's own half-width, and four standard deviations of the scatter, which fewer than one photon in ten
  // thousand goes beyond
  const reach = bandHalfWidth + 4 * bandBlur
  for (let i = 0; i < simulation.written; i++) {
    const across = simulation.hits.across[i]
    const fromLeft = Math.abs(across - bandCentre(defaultApparatus, -1))
    const fromRight = Math.abs(across - bandCentre(defaultApparatus, 1))
    assert.ok(Math.min(fromLeft, fromRight) <= reach, `landed at ${across}`)
    // The bands stand well clear of the axis
    assert.ok(Math.abs(across) > 0.9, `landed at ${across}`)
    assert.ok(Math.abs(simulation.hits.height[i]) <= screenHalfHeight)
  }
  // Every photon that has landed was found first, and so were those now flying from the slits
  const { left, right } = simulation.found
  const flying = simulation.photons.filter((photon) => particleFlying(photon, simulation.time)).length
  assert.equal(left + right, simulation.landed + flying)
  // A fair coin over this many photons strays from a half by about 0.012
  assert.ok(Math.abs(left / (left + right) - 0.5) < 0.05, `${left} left, ${right} right`)
  // Each lamp last flashed within the last few seconds: about three photons a second are found at each slit
  assert.ok(simulation.foundAt.left > simulation.time - 3 && simulation.foundAt.left <= simulation.time)
  assert.ok(simulation.foundAt.right > simulation.time - 3 && simulation.foundAt.right <= simulation.time)
})

void test('a measured photon thrown past the edge of the screen lands on the edge', () => {
  // Slits set wider apart than the panel allows, whose whole image falls beyond the screen: bands centred 5.5 units
  // from the axis, on a screen that ends at 4.5
  const wide: Apparatus = { slitSeparation: 4.4, wavelength: 550 }
  assert.ok(bandCentre(wide, 1) - bandHalfWidth - 4 * bandBlur > screenHalfWidth)
  const simulation = createSimulation()
  fire(simulation, settings({ detector: true, apparatus: wide }), 200, mulberry32(17))
  for (let i = 0; i < 200; i++) {
    assert.equal(Math.abs(simulation.hits.across[i]), screenHalfWidth, `landed at ${simulation.hits.across[i]}`)
  }
  // Those found at the left slit are held at the left edge, in the first bin, and the rest at the right, in the last
  assert.ok(simulation.found.left > 50 && simulation.found.right > 50)
  assert.equal(simulation.bins[0], simulation.found.left)
  assert.equal(simulation.bins[binCount - 1], simulation.found.right)
  assert.equal(total(simulation.bins), 200)
})

void test('a fate is settled as the front of the packet reaches the slits, by the detector as it is just then', () => {
  const off = settings({ rate: 0.5 })
  const on = settings({ rate: 0.5, detector: true })
  // The detector switched on just before the front arrives: the photon is measured, and switching it off again
  // changes nothing
  const early = createSimulation()
  const earlyRandom = mulberry32(3)
  step(early, off, frontArrival - 0.01, earlyRandom)
  assert.equal(early.photons[0].fate, 'undecided')
  assert.equal(early.photons[0].collapseAt, Infinity)
  assert.equal(early.photons[0].landAt, Infinity)
  step(early, on, 0.02, earlyRandom)
  assert.equal(early.photons[0].fate, 'measured')
  step(early, off, 1, earlyRandom)
  assert.equal(early.photons[0].fate, 'measured')
  assert.equal(early.found.left + early.found.right, 1)
  // Switched on just after: it went through unobserved, and stays so as its packet's middle passes the slits
  const late = createSimulation()
  const lateRandom = mulberry32(3)
  step(late, off, frontArrival + 0.01, lateRandom)
  assert.equal(late.photons[0].fate, 'through')
  step(late, on, 1, lateRandom)
  assert.ok(late.time > middleArrival)
  assert.equal(late.photons[0].fate, 'through')
  assert.deepEqual(late.found, { left: 0, right: 0 })
  // The one seed gave both benches the same photon, whenever the detector was switched
  for (const draw of ['chance', 'offset', 'scatter', 'lift'] as const) {
    assert.equal(early.photons[0][draw], late.photons[0][draw], draw)
  }
})

void test('a later photon keeps its own time: its fate is settled, and its wave ages, from the moment it left', () => {
  const off = settings({ rate: 0.5 })
  const on = settings({ rate: 0.5, detector: true })
  const simulation = createSimulation()
  const random = mulberry32(25)
  // At one every two seconds the second photon leaves at 2. Just before the front of its packet reaches the slits
  // its fate is still open, though the first one's was settled long before
  step(simulation, off, 2 + frontArrival - 0.01, random)
  const [first, second] = simulation.photons
  assert.equal(first.fate, 'through')
  assert.equal(second.emittedAt, 2)
  assert.equal(second.fate, 'undecided')
  assert.ok(Math.abs(packetAge(second, simulation.time) - (frontArrival - 0.01)) < 1e-12)
  // The detector, switched on just then, finds it as the middle of its packet arrives, and leaves the first alone
  step(simulation, on, 0.02, random)
  assert.equal(second.fate, 'measured')
  assert.equal(first.fate, 'through')
  assert.ok(Math.abs(second.collapseAt - (2 + middleArrival)) < 1e-12)
  // Its wave is as old as its own flight is long, and its clock stops as it collapses
  assert.ok(Math.abs(packetAge(second, second.collapseAt - 0.25) - (middleArrival - 0.25)) < 1e-12)
  assert.ok(Math.abs(packetAge(second, second.collapseAt + 1) - middleArrival) < 1e-12)
  assert.equal(collapseShare(second, second.collapseAt), 0)
  assert.ok(Math.abs(collapseShare(second, second.collapseAt + collapseTime / 2) - 0.5) < 1e-9)
})

void test('a measured photon is found in a slit as the middle of its packet arrives, and flies straight on', () => {
  for (let seed = 30; seed < 60; seed++) {
    const { simulation, photon, carryOn } = settled(true, seed)
    assert.equal(photon.fate, 'measured')
    assert.equal(photon.side, photon.chance < 0.5 ? -1 : 1)
    assert.ok(Math.abs(photon.collapseAt - middleArrival) < 1e-12)
    assert.equal(photon.collapseAlong, 0)
    const slit = (photon.side * defaultApparatus.slitSeparation) / 2
    assert.ok(Math.abs(photon.collapseAcross - slit) <= slitWidth / 2)
    assert.ok(Math.abs(photon.collapseAcross - (slit + (photon.offset - 0.5) * slitWidth)) < 1e-12)
    // On the line from the source through that point, but for its scatter
    const straight = photon.collapseAcross * magnification
    assert.ok(Math.abs(photon.landAcross - (straight + photon.scatter * bandBlur)) < 1e-12)
    const flight = Math.hypot(screenDistance, photon.landAcross - photon.collapseAcross)
    assert.ok(Math.abs(photon.landAt - (photon.collapseAt + flight / waveSpeed)) < 1e-12)
    const lifted = Math.min(Math.max(photon.lift * beamHalfHeight, -screenHalfHeight), screenHalfHeight)
    assert.equal(photon.landHeight, lifted)
    // Its slit's lamp flashes as it is found
    carryOn(0.5)
    const found = photon.side === -1 ? 'left' : 'right'
    const other = photon.side === -1 ? 'right' : 'left'
    assert.equal(simulation.found[found], 1)
    assert.equal(simulation.foundAt[found], photon.collapseAt)
    assert.equal(simulation.found[other], 0)
    assert.equal(simulation.foundAt[other], -Infinity)
  }
})

void test('a measured photon is dropped as it lands, its wave having collapsed long before', () => {
  for (let seed = 90; seed < 100; seed++) {
    const { simulation, photon, carryOn } = settled(true, seed)
    // Its flight from the slits takes a good second and a half, many times as long as its wave took to collapse
    const flight = photon.landAt - photon.collapseAt
    assert.ok(flight > 1.5 && flight < 2 && flight > 5 * collapseTime, `a flight of ${flight}`)
    // Until just before it lands it is still in flight, and the screen is still bare
    carryOn(photon.landAt - simulation.time - 0.01)
    assert.equal(simulation.landed, 0)
    assert.ok(simulation.photons.includes(photon))
    carryOn(0.02)
    assert.equal(simulation.landed, 1)
    assert.equal(simulation.hits.across[0], Math.fround(photon.landAcross))
    assert.equal(simulation.hits.height[0], Math.fround(photon.landHeight))
    assert.equal(simulation.hits.at[0], Math.fround(photon.landAt))
    assert.ok(!simulation.photons.includes(photon))
  }
})

void test('an unobserved photon stays a wave until the screen, and collapses where and when it lands', () => {
  for (let seed = 30; seed < 60; seed++) {
    const { simulation, photon, carryOn } = settled(false, seed)
    assert.equal(photon.fate, 'through')
    assert.equal(photon.side, 0)
    assert.equal(photon.collapseAt, photon.landAt)
    assert.equal(photon.collapseAlong, screenDistance)
    assert.equal(photon.collapseAcross, photon.landAcross)
    assert.equal(photon.landAcross, interferencePattern(defaultApparatus).quantile(photon.chance))
    // It arrives when the middle of the two slits' waves does
    const leftReach = Math.hypot(screenDistance, photon.landAcross + defaultApparatus.slitSeparation / 2)
    const rightReach = Math.hypot(screenDistance, photon.landAcross - defaultApparatus.slitSeparation / 2)
    const path = pathToSlits(defaultApparatus) + (leftReach + rightReach) / 2
    assert.ok(Math.abs(photon.landAt - path / waveSpeed) < 1e-12)
    // It has no flight as a particle, and is to be found where it lands
    for (const time of [0.5, photon.landAt - 0.01, photon.landAt, photon.landAt + 1]) {
      assert.equal(particleFlying(photon, time), false)
      assert.equal(particleAlong(photon, time), screenDistance)
      assert.equal(particleAcross(photon, time), photon.landAcross)
      assert.equal(particleHeight(photon, time), photon.landHeight)
    }
    // Its hit is written as it lands, and it is dropped once its wave has shrunk to the hit
    carryOn(photon.landAt - simulation.time + collapseTime / 2)
    assert.equal(simulation.landed, 1)
    assert.equal(simulation.hits.across[0], Math.fround(photon.landAcross))
    assert.equal(simulation.hits.height[0], Math.fround(photon.landHeight))
    assert.equal(simulation.hits.at[0], Math.fround(photon.landAt))
    assert.ok(simulation.photons.includes(photon))
    carryOn(collapseTime)
    assert.ok(!simulation.photons.includes(photon))
  }
})

void test('whatever falls on the very end of a step happens in that step, and happens once', () => {
  for (const detector of [false, true]) {
    const simulation = createSimulation()
    const random = mulberry32(26)
    // One photon every ten seconds, so the first has the bench to itself
    const during = settings({ detector, rate: 0.1 })
    // A step that ends at the moment the middle of its packet reaches the slits, where a detector finds it
    step(simulation, during, middleArrival, random)
    const [photon] = simulation.photons
    assert.equal(simulation.time, middleArrival)
    if (detector) assert.equal(photon.collapseAt, simulation.time)
    assert.equal(simulation.found.left + simulation.found.right, detector ? 1 : 0)
    // Its fate was settled on the way there, and with it when it lands: about three seconds after it left
    assert.ok(photon.landAt > 2.5 && photon.landAt < 3.5, `lands at ${photon.landAt}`)
    // Then a step that ends at the moment it lands. The clock is by then well past half the landing time, and the
    // difference of two numbers that close is exact, so the step brings the clock to the landing time itself
    step(simulation, during, 1, random)
    step(simulation, during, photon.landAt - simulation.time, random)
    assert.equal(simulation.time, photon.landAt)
    assert.equal(simulation.landed, 1)
    if (detector) {
      // Its wave collapsed long before, so it is dropped as it lands
      assert.ok(!simulation.photons.includes(photon))
    } else {
      // Its wave collapses from now, and it is dropped by the step that ends as the collapse does
      assert.equal(photon.collapseAt, photon.landAt)
      assert.ok(simulation.photons.includes(photon))
      const collapsed = photon.collapseAt + collapseTime
      step(simulation, during, collapsed - simulation.time, random)
      assert.equal(simulation.time, collapsed)
      assert.ok(!simulation.photons.includes(photon))
    }
    // And in the steps after, nothing is found or lands a second time
    step(simulation, during, 0.5, random)
    step(simulation, during, 0.5, random)
    assert.equal(simulation.found.left + simulation.found.right, detector ? 1 : 0)
    assert.equal(simulation.landed, 1)
    assert.equal(simulation.written, 1)
    assert.equal(total(simulation.bins), 1)
  }
})

void test('the clock of a wave stops when it collapses, and it shrinks to a point over the collapse time', () => {
  for (const detector of [true, false]) {
    const { photon } = settled(detector, 4)
    assert.equal(packetAge(photon, 0.5), 0.5)
    assert.equal(packetAge(photon, photon.collapseAt), photon.collapseAt)
    assert.equal(packetAge(photon, photon.collapseAt + 5), photon.collapseAt)
    assert.equal(collapseShare(photon, photon.collapseAt - 0.01), 0)
    assert.equal(collapseShare(photon, photon.collapseAt), 0)
    for (const share of [0.25, 0.5, 0.75]) {
      assert.ok(Math.abs(collapseShare(photon, photon.collapseAt + share * collapseTime) - share) < 1e-9)
    }
    assert.ok(Math.abs(collapseShare(photon, photon.collapseAt + collapseTime) - 1) < 1e-9)
    assert.equal(collapseShare(photon, photon.collapseAt + 5), 1)
  }
  // Before its fate is settled a wave's clock just runs, and nothing of it has collapsed
  const simulation = createSimulation()
  step(simulation, settings({ rate: 0.5 }), 0.25, mulberry32(4))
  const undecided = simulation.photons[0]
  assert.equal(undecided.fate, 'undecided')
  assert.equal(packetAge(undecided, 0.25), 0.25)
  assert.equal(collapseShare(undecided, 0.25), 0)
  assert.equal(passes(undecided), true)
  // It has no particle yet, and no place to draw one: a view asks whether one is flying before it asks where
  assert.equal(particleFlying(undecided, 0.25), false)
  assert.equal(particleAlong(undecided, 0.25), Infinity)
  assert.equal(particleAcross(undecided, 0.25), Infinity)
  assert.equal(particleHeight(undecided, 0.25), Infinity)
})

void test('the particle of a measured photon flies in a straight line from its slit to where it lands', () => {
  for (let seed = 60; seed < 90; seed++) {
    const { photon } = settled(true, seed)
    const { collapseAt, collapseAcross, landAt, landAcross, landHeight } = photon
    // It waits in its slit until its wave collapses there
    for (const time of [0.5, collapseAt]) {
      assert.equal(particleAlong(photon, time), 0)
      assert.equal(particleAcross(photon, time), collapseAcross)
      assert.equal(particleHeight(photon, time), landHeight / magnification)
    }
    assert.equal(particleFlying(photon, collapseAt - 0.001), false)
    assert.equal(particleFlying(photon, collapseAt), true)
    // In flight it has gone the same share of the way across as it has along
    for (const share of [0.1, 0.35, 0.5, 0.8, 0.99]) {
      const time = collapseAt + share * (landAt - collapseAt)
      assert.equal(particleFlying(photon, time), true)
      assert.ok(Math.abs(particleAlong(photon, time) - share * screenDistance) < 1e-9)
      const across = collapseAcross + share * (landAcross - collapseAcross)
      assert.ok(Math.abs(particleAcross(photon, time) - across) < 1e-9)
      // Its line began at the source, on the axis, so its height grows with its distance from there
      const fromSource = (particleAlong(photon, time) + sourceDistance) / (screenDistance + sourceDistance)
      assert.ok(Math.abs(particleHeight(photon, time) - landHeight * fromSource) < 1e-9)
    }
    // At the wave's own speed
    const travelled = Math.hypot(screenDistance, landAcross - collapseAcross)
    assert.ok(Math.abs(travelled / (landAt - collapseAt) - waveSpeed) < 1e-9)
    // And it rests exactly where it landed
    assert.equal(particleFlying(photon, landAt), false)
    for (const time of [landAt, landAt + 1]) {
      assert.equal(particleAlong(photon, time), screenDistance)
      assert.equal(particleAcross(photon, time), landAcross)
      assert.equal(particleHeight(photon, time), landHeight)
    }
  }
})

void test('every photon that lands leaves one hit where it landed, counted in the bin that point lies in', () => {
  for (const detector of [false, true]) {
    const simulation = createSimulation()
    const random = mulberry32(16)
    // A minute at six a second. Each photon is noted while it is in flight, to be asked afterwards where it landed
    const flown = new Set<Photon>()
    for (let i = 0; i < 3600; i++) {
      step(simulation, settings({ detector }), 1 / 60, random)
      for (const photon of simulation.photons) flown.add(photon)
    }
    assert.equal(flown.size, simulation.emitted)
    // Those that have landed, in the order they did
    const landed = [...flown]
      .filter((photon) => photon.landAt <= simulation.time)
      .sort((first, second) => first.landAt - second.landAt)
    assert.equal(simulation.landed, landed.length)
    assert.ok(landed.length > 300, `${landed.length} landed`)
    const counts = new Uint32Array(binCount)
    landed.forEach((photon, i) => {
      assert.equal(simulation.hits.across[i], Math.fround(photon.landAcross))
      assert.equal(simulation.hits.height[i], Math.fround(photon.landHeight))
      assert.equal(simulation.hits.at[i], Math.fround(photon.landAt))
      counts[binAt(photon.landAcross)]++
    })
    // The histogram is the dots counted, bin for bin, and not its own mirror image
    assert.deepEqual(simulation.bins, counts)
  }
})

void test('the same ten seconds play out the same at 30, 60 and 120 steps a second', () => {
  for (const detector of [false, true]) {
    // A rate whose photons are due well clear of the tenth second, so that rounding in the clock can't add one
    const during = settings({ detector, rate: 5.75 })
    const [slow, ...faster] = [30, 60, 120].map((stepsASecond) => {
      const simulation = createSimulation()
      run(simulation, during, 10, stepsASecond, mulberry32(6))
      return simulation
    })
    // Photons were due every 4/23 of a second from 0: 58 of them in ten seconds
    assert.equal(slow.emitted, 58)
    assert.ok(slow.landed > 30, `${slow.landed} landed`)
    for (const other of faster) assertSame(other, slow)
  }
})

void test('no more than the most allowed are ever in flight, and one due while the bench is full never leaves', () => {
  const simulation = createSimulation()
  const seeded = mulberry32(7)
  let draws = 0
  const random: Random = () => {
    draws++
    return seeded()
  }
  const crowded = settings({ rate: 40 })
  let most = 0
  for (let i = 0; i < 600; i++) {
    step(simulation, crowded, 1 / 60, random)
    assert.ok(simulation.photons.length <= maxInFlight)
    most = Math.max(most, simulation.photons.length)
    // Each photon in flight left at a moment one was due, a whole number of fortieths of a second from the start:
    // none that found the bench full was kept back to leave late, when there was room
    for (const photon of simulation.photons) {
      const due = photon.emittedAt * crowded.rate
      assert.ok(Math.abs(due - Math.round(due)) < 1e-9, `one left at ${photon.emittedAt}`)
    }
  }
  assert.equal(most, maxInFlight)
  // Ten seconds at forty a second would be 400 photons, were there room for them
  assert.ok(simulation.emitted < 200, `${simulation.emitted} left`)
  // One that never left took no draws either
  assert.equal(draws, 4 * simulation.emitted)
  // They stay in the order they left
  for (let i = 1; i < simulation.photons.length; i++) {
    assert.ok(simulation.photons[i].emittedAt > simulation.photons[i - 1].emittedAt)
  }
})

void test('a crowded bench plays out the same at 30, 60 and 120 steps a second, skipping the same photons', () => {
  for (const detector of [false, true]) {
    // Forty a second, far more than there is room for, and again a rate whose photons are due well clear of the
    // tenth second
    const during = settings({ detector, rate: 40.05 })
    const [slow, ...faster] = [30, 60, 120].map((stepsASecond) => {
      const simulation = createSimulation()
      run(simulation, during, 10, stepsASecond, mulberry32(18))
      return simulation
    })
    // 401 photons were due, and most of them found the bench full
    assert.ok(slow.emitted > maxInFlight && slow.emitted < 200, `${slow.emitted} left`)
    assert.ok(slow.landed > 30, `${slow.landed} landed`)
    for (const other of faster) assertSame(other, slow)
  }
})

void test('at six photons a second, the fastest the panel offers, none is skipped', () => {
  for (const detector of [false, true]) {
    for (const apparatus of [defaultApparatus, { slitSeparation: 2, wavelength: 700 }]) {
      const simulation = createSimulation()
      const random = mulberry32(8)
      let most = 0
      for (let i = 0; i < 1215; i++) {
        step(simulation, settings({ detector, apparatus }), 1 / 60, random)
        most = Math.max(most, simulation.photons.length)
      }
      // In 20.25 seconds photons were due at 0 and every sixth of a second after: 122 of them
      assert.equal(simulation.emitted, 122)
      assert.ok(most < maxInFlight, `${most} in flight`)
    }
  }
})

void test('firing lands that many photons at once, counted as flown ones are', () => {
  const simulation = createSimulation()
  const random = mulberry32(9)
  fire(simulation, settings(), 500, random)
  assert.equal(simulation.written, 500)
  assert.equal(simulation.landed, 500)
  assert.equal(simulation.emitted, 500)
  assert.equal(total(simulation.bins), 500)
  assert.equal(simulation.photons.length, 0)
  assert.equal(simulation.time, 0)
  assert.deepEqual(simulation.found, { left: 0, right: 0 })
  // With the detector on they are found at the slits and land in the bands
  step(simulation, settings({ rate: 0 }), 2, random)
  fire(simulation, settings({ detector: true }), 500, random)
  assert.equal(simulation.written, 1000)
  assert.equal(simulation.emitted, 1000)
  assert.equal(total(simulation.bins), 1000)
  assert.equal(simulation.found.left + simulation.found.right, 500)
  assert.ok(Math.abs(simulation.found.left - 250) < 50, `${simulation.found.left} at the left slit`)
  assert.deepEqual(simulation.foundAt, { left: 2, right: 2 })
  for (let i = 500; i < 1000; i++) {
    const across = simulation.hits.across[i]
    const fromCentre = Math.abs(Math.abs(across) - bandCentre(defaultApparatus, 1))
    assert.ok(fromCentre <= bandHalfWidth + 4 * bandBlur, `landed at ${across}`)
    // Each hit is stamped with the moment it was fired
    assert.equal(simulation.hits.at[i], 2)
  }
})

void test('fired photons take the draws flown ones would, and land where they would', () => {
  for (const detector of [false, true]) {
    const flown = createSimulation()
    run(flown, settings({ detector, rate: 5.75 }), 30, 60, mulberry32(10))
    const fired = createSimulation()
    fire(fired, settings({ detector }), flown.emitted, mulberry32(10))
    // Flown photons land in the order they arrive, so the two screens are compared bin by bin, less those still in
    // flight
    const inFlight = flown.emitted - flown.landed
    assert.ok(inFlight > 0 && inFlight < maxInFlight)
    let apart = 0
    for (let i = 0; i < binCount; i++) apart += Math.abs(fired.bins[i] - flown.bins[i])
    assert.equal(apart, inFlight)
  }
})

void test('measured photons land evenly across their bands, as the band density says', () => {
  const simulation = createSimulation()
  // As many as the screen keeps, so every hit is still there to be counted
  const fired = hitCapacity
  fire(simulation, settings({ detector: true }), fired, mulberry32(14))
  // Each band in quarters, with the dark of the screen between them and outside them
  const quarter = bandHalfWidth / 2
  const edges = [-screenHalfWidth]
  for (const centre of [bandCentre(defaultApparatus, -1), bandCentre(defaultApparatus, 1)]) {
    for (let i = -2; i <= 2; i++) edges.push(centre + i * quarter)
  }
  edges.push(screenHalfWidth)
  const counts = edges.slice(1).map(() => 0)
  for (let i = 0; i < fired; i++) {
    const region = edges.findLastIndex((edge) => edge <= simulation.hits.across[i])
    counts[Math.min(region, counts.length - 1)]++
  }
  // The area under the band density over each region, by the midpoint rule in steps of about a thousandth
  const areas = counts.map((_count, region) => {
    const from = edges[region]
    const steps = Math.round((edges[region + 1] - from) * 1000)
    const width = (edges[region + 1] - from) / steps
    let sum = 0
    for (let i = 0; i < steps; i++) sum += bandDensity(defaultApparatus, from + (i + 0.5) * width)
    return sum * width
  })
  const whole = areas.reduce((sum, area) => sum + area, 0)
  counts.forEach((count, i) => {
    // An eighth of the photons in each quarter of a band, but for what the two at its edges lose to the dark beside
    // them, where their scatter throws 1.6% of the photons past each edge. This many photons count a share to within
    // about sqrt(share * (1 - share) / photons): 0.002 for an eighth of them, and 0.001 for those in the dark. So
    // four times that is no accident, and a scatter narrower or wider than the density's blur shows in the dark
    const landed = count / fired
    const expected = areas[i] / whole
    const wander = Math.sqrt((expected * (1 - expected)) / fired)
    assert.ok(Math.abs(landed - expected) < 4 * wander, `${edges[i]} to ${edges[i + 1]}: ${landed}, not ${expected}`)
  })
})

void test('photons land above and below the axis in a bell curve as tall as the beam, held to the screen', () => {
  for (const detector of [false, true]) {
    const simulation = createSimulation()
    const fired = 20000
    fire(simulation, settings({ detector }), fired, mulberry32(15))
    let sum = 0
    let squares = 0
    let atAnEdge = 0
    for (let i = 0; i < fired; i++) {
      const height = simulation.hits.height[i]
      assert.ok(Math.abs(height) <= screenHalfHeight)
      sum += height
      squares += height * height
      if (Math.abs(height) === screenHalfHeight) atAnEdge++
    }
    const mean = sum / fired
    const deviation = Math.sqrt(squares / fired - mean * mean)
    assert.ok(Math.abs(mean) < 0.01, `mean ${mean}`)
    // The screen's edge is 2.63 standard deviations out, so holding heights to it trims the spread by under a
    // hundredth, to 0.377
    assert.ok(Math.abs(deviation - 0.377) < 0.01, `standard deviation ${deviation}`)
    // And puts the 0.85% of photons that would have gone past it on it
    assert.ok(Math.abs(atAnEdge / fired - 0.0085) < 0.003, `${atAnEdge} at an edge`)
  }
})

void test('wiping empties the screen and leaves the photons in flight, and restarting empties both', () => {
  const simulation = createSimulation()
  const random = mulberry32(11)
  const watched = settings({ detector: true })
  run(simulation, watched, 6, 60, random)
  const inFlight = simulation.photons.length
  const emitted = simulation.emitted
  const flashed = { ...simulation.foundAt }
  assert.ok(inFlight > 0 && simulation.landed > 0 && simulation.found.left + simulation.found.right > 0)
  assert.ok(flashed.left > 0 && flashed.right > 0)
  wipe(simulation)
  assert.equal(simulation.written, 0)
  assert.equal(simulation.landed, 0)
  assert.equal(total(simulation.bins), 0)
  assert.deepEqual(simulation.found, { left: 0, right: 0 })
  // Nothing is left of any hit: where it landed, or when
  for (const record of [simulation.hits.across, simulation.hits.height, simulation.hits.at]) {
    assert.ok(record.every((value) => value === 0))
  }
  // When each lamp last flashed is not the screen's to clear
  assert.deepEqual(simulation.foundAt, flashed)
  assert.equal(simulation.wipes, 1)
  assert.equal(simulation.photons.length, inFlight)
  assert.equal(simulation.emitted, emitted)
  // The photons in flight carry on, and land on the clean screen
  run(simulation, watched, 3, 60, random)
  assert.ok(simulation.landed >= inFlight, `${simulation.landed} landed`)
  assert.equal(simulation.written, simulation.landed)
  restart(simulation)
  assert.equal(simulation.written, 0)
  assert.equal(simulation.landed, 0)
  assert.equal(total(simulation.bins), 0)
  assert.equal(simulation.photons.length, 0)
  assert.equal(simulation.emitted, 0)
  assert.equal(simulation.wipes, 2)
  // And the next photon leaves at once
  const restartedAt = simulation.time
  step(simulation, watched, 1 / 60, random)
  assert.equal(simulation.emitted, 1)
  assert.equal(simulation.photons[0].emittedAt, restartedAt)
})

void test('once the screen is full its newest hits overwrite its oldest', () => {
  const simulation = createSimulation()
  const random = mulberry32(12)
  fire(simulation, settings(), hitCapacity, random)
  assert.equal(simulation.written, hitCapacity)
  // A second on, so that later hits can be told from the first
  step(simulation, settings({ rate: 0 }), 1, random)
  fire(simulation, settings(), 3, random)
  assert.equal(simulation.written, hitCapacity + 3)
  assert.equal(simulation.landed, hitCapacity + 3)
  assert.equal(total(simulation.bins), hitCapacity + 3)
  assert.equal(simulation.hits.at.length, hitCapacity)
  assert.deepEqual(Array.from(simulation.hits.at.subarray(0, 5)), [1, 1, 1, 0, 0])
  assert.equal(simulation.hits.at[hitCapacity - 1], 0)
})

void test('the interference pattern is kept until the bench changes', () => {
  const simulation = createSimulation()
  const random = mulberry32(13)
  // Read afresh each time it is asked for, since what is kept changes as photons are fired
  const kept = () => simulation.interference
  // A detector finds photons at the slits without any pattern
  fire(simulation, settings({ detector: true }), 10, random)
  assert.equal(kept(), null)
  fire(simulation, settings(), 10, random)
  const first = kept()
  assert.deepEqual(first?.apparatus, defaultApparatus)
  // The same bench as another object is still the same bench
  fire(simulation, settings({ apparatus: { ...defaultApparatus } }), 10, random)
  assert.equal(kept(), first)
  const wider = { slitSeparation: 2, wavelength: 550 }
  fire(simulation, settings({ apparatus: wider }), 10, random)
  const second = kept()
  assert.notEqual(second, first)
  assert.deepEqual(second?.apparatus, wider)
  // Kept as a copy, so a change the caller makes to its own bench is noticed
  wider.wavelength = 700
  fire(simulation, settings({ apparatus: wider }), 10, random)
  assert.notEqual(kept(), second)
  assert.deepEqual(kept()?.apparatus, { slitSeparation: 2, wavelength: 700 })
})
