import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collapseGain } from '../collapse.ts'
import {
  defaultApparatus,
  drawnWavelength,
  pathToSlits,
  sourceDistance,
  waveSpeed,
  type Apparatus,
} from '../experiment/bench.ts'
import { mulberry32 } from '../experiment/random.ts'
import { collapseTime, createSimulation, step, type Photon, type Simulation } from '../experiment/simulation.ts'
import { lightAt, packetLight, slitWave, sourceWave, waveNumber } from '../experiment/wave.ts'
import {
  arcOpacity,
  createPackets,
  fillPackets,
  firstCrest,
  packetReach,
  packetsLight,
  slitStart,
  slitStrength,
  sourceStrength,
} from './wavefronts.ts'

// The benches the panel can make, from its narrowest slits and shortest light to its widest and longest
const benches: readonly Apparatus[] = [
  defaultApparatus,
  { slitSeparation: 0.8, wavelength: 400 },
  { slitSeparation: 2, wavelength: 700 },
]

// Whether two numbers agree to within a tolerance, as a share of the larger
function near(actual: number, expected: number, tolerance = 1e-9): boolean {
  return Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected))
}

// A bench run for at least this long at a few photons a second, with the detector on or off, and on until no wave is
// in the middle of its collapse: such a wave is seen through its window, which the simulation's own light doesn't have
function running(detector: boolean, seconds: number, seed: number): Simulation {
  const simulation = createSimulation()
  const settings = { detector, rate: 3, apparatus: defaultApparatus }
  const random = mulberry32(seed)
  step(simulation, settings, seconds, random)
  while (simulation.photons.some((photon) => collapsing(photon, simulation.time))) {
    step(simulation, settings, 0.01, random)
  }
  return simulation
}

// The most light the diagram leaves out for this many photons, by not counting a packet's light past its reach
function cutOff(photons: number): number {
  return photons * packetLight(packetReach, 0)
}

// Whether a photon's wave is in the middle of its collapse at a time
function collapsing(photon: Photon, time: number): boolean {
  return time >= photon.collapseAt && time < photon.collapseAt + collapseTime
}

void test("an arc round the source meets the source's wave as the simulation has it", () => {
  for (const reach of [0.3, 1, 2.5, 4.1, 5.5]) {
    for (const angle of [-1.2, -0.4, 0, 0.3, 0.9]) {
      const along = -sourceDistance + reach * Math.cos(angle)
      const across = reach * Math.sin(angle)
      const expected = sourceWave(along, across)
      assert.ok(near(sourceStrength(reach, angle), expected.strength), `${reach} at ${angle}`)
      assert.ok(near(reach, expected.path))
    }
  }
})

void test("an arc round either slit meets that slit's wave as the simulation has it, sign and all", () => {
  let negative = 0
  for (const apparatus of benches) {
    const start = slitStart(apparatus)
    for (const side of [-1, 1] as const) {
      const slit = (side * apparatus.slitSeparation) / 2
      for (const reach of [0, 0.2, 1, 3.3, 6.5]) {
        for (const angle of [-1.5, -1.1, -0.5, 0, 0.2, 0.8, 1.4]) {
          const expected = slitWave(apparatus, side, reach * Math.cos(angle), slit + reach * Math.sin(angle))
          const strength = slitStrength(start, reach, angle)
          assert.ok(near(strength, expected.strength), `${reach} at ${angle}`)
          assert.ok(near(pathToSlits(apparatus) + reach, expected.path))
          if (strength < 0) negative++
        }
      }
    }
  }
  // Far off a slit's axis its wave is turned over, and the twin keeps that
  assert.ok(negative > 0)
})

void test('crests lie a wavelength apart, where the wave number times the path less the shared turn is whole', () => {
  for (const apparatus of benches) {
    const wavelength = drawnWavelength(apparatus)
    for (const turn of [0, 1, Math.PI, 6]) {
      for (const path of [0, 0.01, 1.7, 4.2, 9]) {
        const crest = firstCrest(path, wavelength, turn)
        assert.ok(crest >= path - 1e-12 && crest < path + wavelength, `${path} at ${turn}`)
        const turns = (waveNumber(apparatus) * crest - turn) / (2 * Math.PI)
        assert.ok(Math.abs(turns - Math.round(turns)) < 1e-9, `${turns}`)
      }
    }
  }
})

void test("in front of the barrier, the source's strength times the packets' light is the photons' light", () => {
  let checked = 0
  for (const seed of [1, 2, 3, 4]) {
    for (const detector of [false, true]) {
      const simulation = running(detector, 4, seed)
      const { photons, time } = simulation
      const packets = createPackets()
      fillPackets(packets, photons, time)
      for (const [reach, angle] of [
        [1, 0],
        [2.2, 0.3],
        [3.9, -0.5],
      ]) {
        const along = -sourceDistance + reach * Math.cos(angle)
        const across = reach * Math.sin(angle)
        // The photons whose waves have collapsed have no light left
        let expected = 0
        for (const photon of photons) {
          if (time >= photon.collapseAt) continue
          expected += lightAt(defaultApparatus, along, across, waveSpeed * (time - photon.emittedAt))
        }
        const drawn = sourceStrength(reach, angle) ** 2 * packetsLight(packets, reach, along, across, false)
        assert.ok(near(drawn, expected, cutOff(photons.length)), `${drawn} against ${expected}`)
        checked++
      }
    }
  }
  assert.ok(checked >= 12, `${checked}`)
})

void test("behind the barrier only waves that pass it have light, each slit's as the photons' light from it", () => {
  const unobserved = running(false, 5, 3)
  const packets = createPackets()
  fillPackets(packets, unobserved.photons, unobserved.time)
  const start = slitStart(defaultApparatus)
  const slit = -defaultApparatus.slitSeparation / 2
  for (const [reach, angle] of [
    [0.5, 0],
    [2, 0.4],
    [4, -0.3],
  ]) {
    const along = reach * Math.cos(angle)
    const across = slit + reach * Math.sin(angle)
    const path = pathToSlits(defaultApparatus) + reach
    let expected = 0
    for (const photon of unobserved.photons) {
      if (photon.fate !== 'through' || unobserved.time >= photon.collapseAt) continue
      expected += packetLight(path, waveSpeed * (unobserved.time - photon.emittedAt))
    }
    assert.ok(near(packetsLight(packets, path, along, across, true), expected, cutOff(unobserved.photons.length)))
    assert.ok(slitStrength(start, reach, angle) ** 2 * expected >= 0)
  }
  // With the detector on, every wave ends at the slits
  const measured = running(true, 5, 3)
  fillPackets(packets, measured.photons, measured.time)
  assert.ok(packets.count > 0)
  for (let path = 4; path < 12; path += 0.05) assert.equal(packetsLight(packets, path, 1, 0, true), 0)
})

void test("a collapsing wave's light drains into the point it is found at", () => {
  // A measured photon, part of the way through its collapse at its slit
  const simulation = createSimulation()
  const settings = { detector: true, rate: 0.01, apparatus: defaultApparatus }
  step(simulation, settings, 1, mulberry32(4))
  const [photon] = simulation.photons
  step(simulation, settings, photon.collapseAt + 0.9 * collapseTime - simulation.time, mulberry32(5))
  const packets = createPackets()
  fillPackets(packets, simulation.photons, simulation.time)
  assert.equal(packets.count, 1)
  const travelled = packets.travelled[0]
  const gain = collapseGain(0.9)
  // At the point itself the light has the whole of its strengthening; a unit off it, nearly none
  assert.ok(near(packetsLight(packets, travelled, 0, photon.collapseAcross, false), gain * gain, 1e-6))
  assert.ok(packetsLight(packets, travelled, -0.7, photon.collapseAcross + 0.7, false) < 0.05)
  // Once its collapse is over it is not copied at all
  step(simulation, settings, 0.2 * collapseTime, mulberry32(6))
  fillPackets(packets, simulation.photons, simulation.time)
  assert.equal(packets.count, 0)
})

void test('no number out of bounds reaches the light, whatever is in flight', () => {
  for (const detector of [false, true]) {
    const simulation = running(detector, 6, 7)
    const packets = createPackets()
    for (let time = simulation.time; time < simulation.time + 0.6; time += 0.01) {
      fillPackets(packets, simulation.photons, time)
      assert.ok(Number.isFinite(packets.nearest) && Number.isFinite(packets.farthest))
      for (let path = 0; path < 13; path += 0.1) {
        assert.ok(Number.isFinite(packetsLight(packets, path, 2, -1, true)))
        assert.ok(Number.isFinite(packetsLight(packets, path, -2, 1, false)))
      }
    }
  }
})

void test('an arc is drawn more strongly the more light it has, levelling off, and not where it has little', () => {
  assert.equal(arcOpacity(0), 0)
  assert.equal(arcOpacity(1e-5), 0)
  let last = 0
  for (const light of [0.001, 0.01, 0.05, 0.2, 1, 9]) {
    const opacity = arcOpacity(light)
    assert.ok(opacity > last && opacity < 1, `${light}`)
    last = opacity
  }
  assert.ok(near(arcOpacity(0.12 * 0.12), 0.95 / 2))
})
