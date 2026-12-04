import assert from 'node:assert/strict'
import { test } from 'node:test'
import { drawnWavelength, screenDistance, screenHalfWidth, type Apparatus } from '../experiment/bench.ts'
import { interferencePattern } from '../experiment/pattern.ts'
import { slitWave } from '../experiment/wave.ts'
import { brightFringes, mostFringes } from './fringes.ts'

// The benches the panel can make, from its narrowest slits and shortest light to its widest and longest
const benches: readonly Apparatus[] = [
  { slitSeparation: 1.2, wavelength: 550 },
  { slitSeparation: 0.8, wavelength: 400 },
  { slitSeparation: 2, wavelength: 400 },
  { slitSeparation: 0.8, wavelength: 700 },
  { slitSeparation: 2, wavelength: 700 },
]

// The bright fringes of a bench, as a plain list
function fringesOf(apparatus: Apparatus): number[] {
  const fringes = new Float64Array(mostFringes)
  const count = brightFringes(apparatus, fringes)
  return Array.from(fringes.subarray(0, count))
}

// How much farther a point on the screen is from the left slit than from the right
function difference(apparatus: Apparatus, across: number): number {
  return slitWave(apparatus, -1, screenDistance, across).path - slitWave(apparatus, 1, screenDistance, across).path
}

void test("at each bright fringe the two slits' paths differ by a whole number of wavelengths", () => {
  for (const apparatus of benches) {
    const wavelength = drawnWavelength(apparatus)
    const fringes = fringesOf(apparatus)
    const orders = fringes.map((across) => difference(apparatus, across) / wavelength)
    for (const order of orders) assert.ok(Math.abs(order - Math.round(order)) < 1e-9, `${order}`)
    // And every whole number the screen reaches has its fringe, one each, in order from the left edge
    const reach = Math.floor(difference(apparatus, screenHalfWidth) / wavelength)
    assert.deepEqual(
      orders.map(Math.round),
      Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach),
    )
  }
})

void test('the fringes lie on the screen, the middle one on the axis and the rest in pairs either side', () => {
  for (const apparatus of benches) {
    const fringes = fringesOf(apparatus)
    assert.ok(fringes.length % 2 === 1 && fringes.length < mostFringes)
    assert.equal(fringes[(fringes.length - 1) / 2], 0)
    for (let i = 0; i < fringes.length; i++) {
      assert.ok(Math.abs(fringes[i]) <= screenHalfWidth)
      assert.ok(Math.abs(fringes[i] + fringes[fringes.length - 1 - i]) < 1e-12)
      if (i > 0) assert.ok(fringes[i] > fringes[i - 1])
    }
  }
})

void test('the first fringe out lies about where the far-off approximation puts it', () => {
  for (const apparatus of benches) {
    const fringes = fringesOf(apparatus)
    const middle = (fringes.length - 1) / 2
    // Far off, the paths from the two slits are parallel, and differ by the slits' separation times the sine of their
    // angle off the axis
    const angle = Math.asin(drawnWavelength(apparatus) / apparatus.slitSeparation)
    const far = screenDistance * Math.tan(angle)
    assert.ok(Math.abs(fringes[middle + 1] - far) < 0.03 * far, `${fringes[middle + 1]} against ${far}`)
  }
})

void test('the fringes are where the interference pattern is brightest', () => {
  for (const apparatus of benches) {
    const { density } = interferencePattern(apparatus)
    // About how far apart the fringes are near the axis, which is half a fringe from one to the dark line beside it
    const spacing = (drawnWavelength(apparatus) * screenDistance) / apparatus.slitSeparation
    for (const across of fringesOf(apparatus)) {
      assert.ok(density(across) > density(across + spacing / 2), `${across}`)
      assert.ok(density(across) > density(across - spacing / 2), `${across}`)
    }
  }
})
