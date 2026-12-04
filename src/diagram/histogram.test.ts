import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultApparatus, screenHalfWidth } from '../experiment/bench.ts'
import { bandDensity, interferencePattern } from '../experiment/pattern.ts'
import { mulberry32 } from '../experiment/random.ts'
import { binAt, binCount, createSimulation, fire } from '../experiment/simulation.ts'
import {
  createExpected,
  curveShare,
  expectedCount,
  fewestDrawnFor,
  fillExpected,
  fullCount,
  sampleAcross,
  sampleCount,
  samplesPerBin,
} from './histogram.ts'

// A screen with this many photons fired at it at once, with the detector on or off
function fired(detector: boolean, count: number, seed: number): Uint32Array {
  const simulation = createSimulation()
  fire(simulation, { detector, rate: 2, apparatus: defaultApparatus }, count, mulberry32(seed))
  return simulation.bins
}

// The curve for the detector on or off, on the bench as it opens
function curveFor(detector: boolean) {
  const expected = createExpected()
  const { density } = interferencePattern(defaultApparatus)
  fillExpected(expected, detector ? (across) => bandDensity(defaultApparatus, across) : density)
  return expected
}

void test("the curve's points lie evenly across the screen, so many to each bin, in the middle of their shares", () => {
  assert.equal(sampleCount, binCount * samplesPerBin)
  const width = (2 * screenHalfWidth) / sampleCount
  assert.ok(Math.abs(sampleAcross(0) - (-screenHalfWidth + width / 2)) < 1e-12)
  assert.ok(Math.abs(sampleAcross(sampleCount - 1) - (screenHalfWidth - width / 2)) < 1e-12)
  for (let i = 0; i < sampleCount; i++) assert.equal(binAt(sampleAcross(i)), Math.floor(i / samplesPerBin))
})

void test('the counts expected across the screen add up to the photons landed', () => {
  for (const detector of [false, true]) {
    const expected = curveFor(detector)
    for (const landed of [1, 500, 12345]) {
      let sum = 0
      for (let i = 0; i < sampleCount; i++) sum += expectedCount(expected, i, landed) / samplesPerBin
      assert.ok(Math.abs(sum - landed) < 1e-9 * landed, `${sum}`)
    }
  }
})

void test('the bins of a well-filled screen follow the counts the curve expects', () => {
  for (const detector of [false, true]) {
    const landed = 40000
    const bins = fired(detector, landed, detector ? 1 : 2)
    const expected = curveFor(detector)
    for (let bin = 0; bin < binCount; bin++) {
      let mean = 0
      for (let i = 0; i < samplesPerBin; i++) mean += expectedCount(expected, bin * samplesPerBin + i, landed)
      mean /= samplesPerBin
      // Five standard deviations of a count that many photons might each fall in, and a little for the curve's
      // points standing in for the whole of their bin
      const allowed = 5 * Math.sqrt(mean) + 0.05 * mean + 2
      assert.ok(Math.abs(bins[bin] - mean) < allowed, `bin ${bin}: ${bins[bin]} against ${mean}`)
    }
  }
})

void test("neither the bars nor the curve run past the histogram's full width, and one of them reaches it", () => {
  for (const detector of [false, true]) {
    const expected = curveFor(detector)
    for (const count of [1, 20, 500, 5000]) {
      const bins = fired(detector, count, count)
      const landed = count
      const full = fullCount(expected, bins, landed)
      let longest = 0
      for (const bin of bins) {
        assert.ok(bin / full <= 1)
        longest = Math.max(longest, bin / full)
      }
      for (let i = 0; i < sampleCount; i++) {
        const share = curveShare(expected, i, landed, full)
        assert.ok(share >= 0 && share <= 1 + 1e-12)
        longest = Math.max(longest, share)
      }
      assert.ok(Math.abs(longest - 1) < 1e-12)
    }
  }
})

void test('with nothing landed, the curve is drawn by its shape, its peak reaching the full width', () => {
  for (const detector of [false, true]) {
    const expected = curveFor(detector)
    const full = fullCount(expected, new Uint32Array(binCount), 0)
    let longest = 0
    for (let i = 0; i < sampleCount; i++) {
      const share = curveShare(expected, i, 0, full)
      assert.ok(Math.abs(share - expected.density[i] / expected.peak) < 1e-12)
      longest = Math.max(longest, share)
    }
    assert.equal(longest, 1)
  }
})

void test("a first photon's bar stands well short of the full width, under a curve of the size it had before", () => {
  for (const detector of [false, true]) {
    const expected = curveFor(detector)
    const before = fullCount(expected, new Uint32Array(binCount), 0)
    const bins = fired(detector, 1, 1)
    const full = fullCount(expected, bins, 1)
    for (const bin of bins) assert.ok(bin / full < 0.5, `${bin} of ${full}`)
    for (let i = 0; i < sampleCount; i++) {
      assert.ok(Math.abs(curveShare(expected, i, 1, full) - curveShare(expected, i, 0, before)) < 1e-12)
    }
  }
})

void test('once enough have landed, the curve is the count each bin is expected to hold for them', () => {
  for (const detector of [false, true]) {
    const expected = curveFor(detector)
    for (const landed of [fewestDrawnFor, 500, 5000]) {
      const full = fullCount(expected, fired(detector, landed, landed), landed)
      for (let i = 0; i < sampleCount; i++) {
        const count = curveShare(expected, i, landed, full) * full
        assert.ok(Math.abs(count - expectedCount(expected, i, landed)) < 1e-9 * landed, `${count}`)
      }
    }
  }
})
