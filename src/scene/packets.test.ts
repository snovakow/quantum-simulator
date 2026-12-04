import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultApparatus, magnification, screenDistance, slitWidth, waveSpeed } from '../experiment/bench.ts'
import { mulberry32 } from '../experiment/random.ts'
import { collapseTime, createSimulation, particleHeight, step, type Photon } from '../experiment/simulation.ts'
import { clearRow, collapseGain, collapseRadius, rowWeight, waveBehind, writeRow, type PacketRow } from './packets.ts'

// A row filled with numbers no step writes, so a check can tell what was written
function blankRow(): PacketRow {
  return {
    travelled: -1,
    behind: -1,
    weight: -1,
    narrowing: -1,
    centreAcross: -1,
    centreAlong: -1,
    centreHeight: -1,
  }
}

// The numbers of a row, in the order the shaders take them
function numbers(row: PacketRow): number[] {
  return [
    row.travelled,
    row.behind,
    row.weight,
    row.narrowing,
    row.centreAcross,
    row.centreAlong,
    row.centreHeight,
  ]
}

// The row a photon's wave is drawn from at a time
function rowAt(photon: Photon, time: number): PacketRow {
  const row = blankRow()
  writeRow(row, photon, time)
  return row
}

// The one photon on a bench that has run this long since it left the source, at a rate so slow that no other leaves,
// with the detector on or off
function flown(detector: boolean, seconds: number, seed: number): Photon {
  const simulation = createSimulation()
  step(simulation, { detector, rate: 0.01, apparatus: defaultApparatus }, seconds, mulberry32(seed))
  assert.equal(simulation.photons.length, 1)
  return simulation.photons[0]
}

void test('a row no photon fills draws nothing anywhere', () => {
  const row = blankRow()
  clearRow(row)
  assert.equal(row.weight, 0)
  assert.ok(numbers(row).every(Number.isFinite))
  for (const [across, along, height] of [
    [0, 0, 0],
    [1.3, -2, 0],
    [-4, 6, 0.5],
  ]) {
    assert.equal(rowWeight(row, across, along, height), 0)
  }
})

void test('an undecided photon has no Infinity in its row, and draws its whole wave', () => {
  for (const seed of [1, 2, 3]) {
    const photon = flown(false, 0.3, seed)
    assert.equal(photon.fate, 'undecided')
    const row = rowAt(photon, 0.3)
    assert.ok(numbers(row).every(Number.isFinite), numbers(row).join(', '))
    assert.ok(Math.abs(row.travelled - waveSpeed * 0.3) < 1e-12)
    assert.equal(row.behind, 1)
    assert.equal(row.weight, 1)
    assert.equal(row.narrowing, 0)
    assert.deepEqual([row.centreAcross, row.centreAlong, row.centreHeight], [0, 0, 0])
    // With no window, its light counts in full wherever it is
    assert.equal(rowWeight(row, 2.5, 4, 0.3), 1)
  }
})

void test("a collapsing wave's window shrinks from 20.1 to 0.1 as it grows from 1 to 3 times as strong", () => {
  assert.ok(Math.abs(collapseRadius(0) - 20.1) < 1e-12)
  assert.ok(Math.abs(collapseRadius(1) - 0.1) < 1e-12)
  assert.equal(collapseGain(0), 1)
  assert.equal(collapseGain(1), 3)
  // Halfway, the radius has shrunk by the cube of what is left, and the strength has grown in step with the share
  assert.ok(Math.abs(collapseRadius(0.5) - 2.6) < 1e-12, `${collapseRadius(0.5)}`)
  assert.equal(collapseGain(0.5), 2)
  // Steadily, all the way
  for (let i = 1; i <= 100; i++) {
    assert.ok(collapseRadius(i / 100) < collapseRadius((i - 1) / 100), `radius at ${i}%`)
    assert.ok(collapseGain(i / 100) > collapseGain((i - 1) / 100), `gain at ${i}%`)
  }
  // A measured photon's row, as its collapse begins and just before it ends
  const photon = flown(true, 1, 4)
  const starting = rowAt(photon, photon.collapseAt)
  assert.ok(Math.abs(starting.narrowing - 1 / (20.1 * 20.1)) < 1e-15)
  assert.equal(starting.weight, 1)
  const ending = rowAt(photon, photon.collapseAt + 0.9999 * collapseTime)
  assert.ok(Math.abs(ending.narrowing - 1 / (0.1 * 0.1)) < 1e-6, `${ending.narrowing}`)
  assert.ok(Math.abs(ending.weight - 9) < 1e-2, `${ending.weight}`)
  // Before it begins the wave is seen whole
  assert.equal(rowAt(photon, photon.collapseAt - 0.01).narrowing, 0)
})

void test('a wave that has finished collapsing weighs nothing', () => {
  // A measured photon stays in flight as a particle after its wave has collapsed at its slit
  const measured = flown(true, 1, 5)
  for (const after of [0, 0.05, 0.6]) {
    const row = rowAt(measured, measured.collapseAt + collapseTime + after)
    assert.equal(row.weight, 0, `${after} s after`)
    assert.ok(numbers(row).every(Number.isFinite))
  }
  const passing = flown(false, 1, 6)
  assert.equal(rowAt(passing, passing.collapseAt + collapseTime).weight, 0)
  assert.ok(rowAt(passing, passing.collapseAt + 0.5 * collapseTime).weight > 1)
})

void test('a collapsing wave stops where it was as its collapse began', () => {
  for (const detector of [false, true]) {
    const photon = flown(detector, 1, 7)
    const travelled = waveSpeed * (photon.collapseAt - photon.emittedAt)
    for (const later of [0, 0.07, 0.17]) {
      assert.ok(Math.abs(rowAt(photon, photon.collapseAt + later).travelled - travelled) < 1e-12)
    }
    assert.ok(rowAt(photon, photon.collapseAt - 0.1).travelled < travelled)
  }
})

void test("a measured photon's wave ends at the slits and collapses into the one it is found at", () => {
  for (const seed of [8, 9, 10, 11]) {
    const photon = flown(true, 1, seed)
    assert.equal(photon.fate, 'measured')
    const row = rowAt(photon, photon.collapseAt)
    assert.equal(row.behind, 0)
    assert.equal(row.centreAlong, 0)
    const slit = (photon.side * defaultApparatus.slitSeparation) / 2
    assert.ok(Math.abs(row.centreAcross - slit) <= slitWidth / 2, `${row.centreAcross} in the slit at ${slit}`)
    // In its slit the photon is nearer the axis than where it lands, on the line from the source
    assert.ok(Math.abs(row.centreHeight - photon.landHeight / magnification) < 1e-12)
  }
})

void test('a measured wave collapses to where the photon was found, which stays put as its particle flies off', () => {
  for (const seed of [6, 7, 10, 14]) {
    const photon = flown(true, 1, seed)
    const found = [photon.collapseAcross, 0, photon.landHeight / magnification]
    for (const share of [0, 0.4, 0.8, 0.99]) {
      const time = photon.collapseAt + share * collapseTime
      const row = rowAt(photon, time)
      assert.deepEqual([row.centreAcross, row.centreAlong, row.centreHeight], found, `${share} of the way`)
    }
    // By the end of the collapse the particle has risen or fallen from that point toward where it lands
    const late = photon.collapseAt + 0.99 * collapseTime
    assert.ok(Math.abs(particleHeight(photon, late) - photon.landHeight / magnification) > 0.01)
  }
})

void test('a photon that passes both slits collapses to where it lands on the screen', () => {
  for (const seed of [12, 13, 14]) {
    const photon = flown(false, 1, seed)
    assert.equal(photon.fate, 'through')
    const row = rowAt(photon, photon.collapseAt + 0.1)
    assert.equal(row.behind, 1)
    assert.deepEqual([row.centreAcross, row.centreAlong, row.centreHeight], [
      photon.landAcross,
      screenDistance,
      photon.landHeight,
    ])
  }
})

void test("the window narrows a collapsing wave's light by the square of the window over its wave", () => {
  const photon = flown(true, 1, 15)
  for (const share of [0, 0.3, 0.7, 0.95]) {
    const row = rowAt(photon, photon.collapseAt + share * collapseTime)
    const radius = collapseRadius(share)
    const gain = collapseGain(share)
    // One radius from the point it collapses to, in any direction, the wave's window is down to exp(-1/2), and the
    // light's to its square
    const away = radius / Math.sqrt(3)
    const at = [row.centreAcross + away, row.centreAlong - away, row.centreHeight + away] as const
    const expected = (gain * Math.exp(-0.5)) ** 2
    assert.ok(Math.abs(rowWeight(row, ...at) - expected) < 1e-12, `${share} of the way`)
    // At the point itself the light has the whole of its strengthening
    assert.ok(Math.abs(rowWeight(row, row.centreAcross, row.centreAlong, row.centreHeight) - gain * gain) < 1e-12)
  }
})

void test('a wave is behind the barrier from when it is let through both slits until its collapse is over', () => {
  // Not while it is still undecided, on its way to the slits
  const early = flown(false, 0.3, 16)
  assert.equal(waveBehind(early, 0.3), false)
  const passing = flown(false, 1, 16)
  assert.equal(waveBehind(passing, 1), true)
  assert.equal(waveBehind(passing, passing.collapseAt + 0.5 * collapseTime), true)
  assert.equal(waveBehind(passing, passing.collapseAt + collapseTime), false)
  // A measured photon's wave never is, which with the detector on is every photon's
  const measured = flown(true, 1, 16)
  for (const time of [1, measured.collapseAt, measured.collapseAt + 0.1, measured.landAt - 0.01]) {
    assert.equal(waveBehind(measured, time), false, `at ${time}`)
  }
})
