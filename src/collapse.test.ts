import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collapsed, collapseGain, collapseNarrowing, collapseRadius, collapseWeight } from './collapse.ts'
import { defaultApparatus } from './experiment/bench.ts'
import { mulberry32 } from './experiment/random.ts'
import { collapseTime, createSimulation, step, type Photon } from './experiment/simulation.ts'

// The one photon on a bench that has run this long since it left the source, at a rate so slow that no other leaves,
// with the detector on or off
function flown(detector: boolean, seconds: number, seed: number): Photon {
  const simulation = createSimulation()
  step(simulation, { detector, rate: 0.01, apparatus: defaultApparatus }, seconds, mulberry32(seed))
  assert.equal(simulation.photons.length, 1)
  return simulation.photons[0]
}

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
})

void test('a wave not yet found is seen whole, at its own strength', () => {
  for (const detector of [false, true]) {
    // Still on its way to the slits, its fate not yet settled, and later on its way to where it is found
    for (const seconds of [0.3, 1]) {
      const photon = flown(detector, seconds, 1)
      assert.ok(photon.collapseAt > seconds)
      assert.equal(collapsed(photon, seconds), false)
      assert.equal(collapseWeight(photon, seconds), 1)
      assert.equal(collapseNarrowing(photon, seconds), 0)
    }
  }
})

void test("a collapsing wave's light grows by the square of its strengthening as its window narrows", () => {
  for (const detector of [false, true]) {
    const photon = flown(detector, 1, 2)
    for (const share of [0, 0.25, 0.5, 0.9]) {
      const time = photon.collapseAt + share * collapseTime
      const gain = collapseGain(share)
      const radius = collapseRadius(share)
      assert.ok(Math.abs(collapseWeight(photon, time) - gain * gain) < 1e-9, `${share} of the way`)
      assert.ok(Math.abs(collapseNarrowing(photon, time) - 1 / (radius * radius)) < 1e-6, `${share} of the way`)
    }
  }
})

void test('a wave that has finished collapsing weighs nothing', () => {
  for (const detector of [false, true]) {
    const photon = flown(detector, 1, 3)
    for (const after of [0, 0.05, 0.6]) {
      const time = photon.collapseAt + collapseTime + after
      assert.equal(collapsed(photon, time), true)
      assert.equal(collapseWeight(photon, time), 0, `${after} s after`)
    }
    assert.equal(collapsed(photon, photon.collapseAt + 0.5 * collapseTime), false)
  }
})
