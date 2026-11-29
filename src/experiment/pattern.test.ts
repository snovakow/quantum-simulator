import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultApparatus, magnification, screenHalfWidth, slitWidth, type Apparatus } from './bench.ts'
import { bandBlur, bandCentre, bandDensity, bandHalfWidth, erf, interferencePattern } from './pattern.ts'
import { mulberry32 } from './random.ts'
import { screenIntensity, type Side } from './wave.ts'

// The left slit and the right
const sides: Side[] = [-1, 1]

// The bench the app opens with, and the corners of what the panel offers
const benches: Apparatus[] = [
  defaultApparatus,
  { slitSeparation: 0.8, wavelength: 400 },
  { slitSeparation: 0.8, wavelength: 700 },
  { slitSeparation: 2, wavelength: 400 },
  { slitSeparation: 2, wavelength: 700 },
]

// A bench in words, for the message of a check that fails on it
const describe = ({ slitSeparation, wavelength }: Apparatus) => `slits ${slitSeparation} apart, ${wavelength} nm`

// The area under a curve between two points across the screen, by the midpoint rule in steps of a thousandth
function area(curve: (across: number) => number, from: number, to: number): number {
  const steps = Math.round((to - from) * 1000)
  const width = (to - from) / steps
  let sum = 0
  for (let i = 0; i < steps; i++) sum += curve(from + (i + 0.5) * width)
  return sum * width
}

void test('the interference pattern spreads photons from one edge of the screen to the other, in order', () => {
  for (const apparatus of benches) {
    const pattern = interferencePattern(apparatus)
    assert.equal(pattern.quantile(0), -screenHalfWidth, describe(apparatus))
    assert.equal(pattern.quantile(1), screenHalfWidth, describe(apparatus))
    let last = -screenHalfWidth
    for (let i = 0; i <= 5000; i++) {
      const across = pattern.quantile(i / 5000)
      assert.ok(across >= last && across <= screenHalfWidth, `${describe(apparatus)}, share ${i / 5000}`)
      last = across
    }
    // A share outside 0 to 1 is held to the screen's edges
    assert.equal(pattern.quantile(-0.5), -screenHalfWidth, describe(apparatus))
    assert.equal(pattern.quantile(1.5), screenHalfWidth, describe(apparatus))
  }
})

void test('the interference pattern is the brightness of the screen, measured against its brightest point', () => {
  for (const apparatus of benches) {
    const pattern = interferencePattern(apparatus)
    assert.equal(pattern.density(0), 1, describe(apparatus))
    const centre = screenIntensity(apparatus, 0)
    for (let i = 0; i <= 900; i++) {
      const across = -screenHalfWidth + i * 0.01
      const density = pattern.density(across)
      assert.ok(density > 0 && density <= 1, `${describe(apparatus)}, at ${across}`)
      assert.ok(Math.abs(density - screenIntensity(apparatus, across) / centre) < 1e-12, `at ${across}`)
    }
  }
})

void test('the pattern keeps the bench it was worked out for, whatever becomes of the one it was given', () => {
  const bench = { ...defaultApparatus }
  const pattern = interferencePattern(bench)
  const before = pattern.density(0.6)
  bench.wavelength = 700
  bench.slitSeparation = 2
  assert.equal(pattern.density(0.6), before)
})

void test('forty thousand photons drawn from the interference pattern land as its density says', () => {
  const pattern = interferencePattern(defaultApparatus)
  const random = mulberry32(11)
  const draws = 40000
  // The screen in seven coarse regions, each about a fringe wide
  const edges = [-screenHalfWidth, -3, -1.5, -0.5, 0.5, 1.5, 3, screenHalfWidth]
  const counts = edges.slice(1).map(() => 0)
  for (let i = 0; i < draws; i++) {
    const across = pattern.quantile(random())
    const region = edges.findLastIndex((edge) => edge <= across)
    counts[Math.min(region, counts.length - 1)]++
  }
  const whole = area(pattern.density, -screenHalfWidth, screenHalfWidth)
  counts.forEach((count, i) => {
    // A region holding a quarter of the photons is counted to within about 0.002 by this many draws, so a share
    // 0.01 out is no accident
    const expected = area(pattern.density, edges[i], edges[i + 1]) / whole
    const drawn = count / draws
    assert.ok(Math.abs(drawn - expected) < 0.01, `${edges[i]} to ${edges[i + 1]}: ${drawn}, not ${expected}`)
  })
})

void test('a hundred thousand photons follow the narrowest fringes the panel can make, bin by bin', () => {
  // Slits 2 units apart in violet light, whose fringes are about half a unit from one to the next, counted in ninety
  // bins a tenth of a unit wide
  const pattern = interferencePattern({ slitSeparation: 2, wavelength: 400 })
  const random = mulberry32(12)
  const draws = 100000
  const counts = new Uint32Array(90)
  const width = (2 * screenHalfWidth) / counts.length
  for (let i = 0; i < draws; i++) {
    const bin = Math.floor((pattern.quantile(random()) + screenHalfWidth) / width)
    counts[Math.min(bin, counts.length - 1)]++
  }
  const whole = area(pattern.density, -screenHalfWidth, screenHalfWidth)
  // The density gives each bin its share of the photons, and a bin counts that many give or take about their square
  // root. So the square of how far out a bin's count is, over the number it was given, comes to about 1, and the
  // ninety of them together to about 90, give or take 13: the chi-square test. A pattern tabulated too coarsely to
  // follow these fringes, or a few cells out of place, comes to thousands
  let misfit = 0
  counts.forEach((count, i) => {
    const from = -screenHalfWidth + i * width
    const expected = (area(pattern.density, from, from + width) / whole) * draws
    misfit += (count - expected) ** 2 / expected
  })
  assert.ok(misfit < 150, `a misfit of ${misfit}`)
})

void test('each band is the image of its slit, thrown from the source', () => {
  // On the bench the app opens with, the slits are 0.6 either side of the axis and the screen shows them 2.5 times
  // as large
  assert.equal(magnification, 2.5)
  assert.equal(bandCentre(defaultApparatus, -1), -1.5)
  assert.equal(bandCentre(defaultApparatus, 1), 1.5)
  assert.equal(bandHalfWidth, (slitWidth / 2) * magnification)
  assert.equal(bandHalfWidth, 0.3125)
  // Much wider than its blur, a twentieth of a unit, so a band's edges are soft and its middle is flat
  assert.equal(bandBlur, 0.05)
  assert.ok(bandHalfWidth > 6 * bandBlur)
})

void test('the two bands peak at their centres, with next to nothing on the axis or out by the edges', () => {
  for (const apparatus of benches) {
    for (const side of sides) {
      const centre = bandCentre(apparatus, side)
      assert.ok(Math.abs(bandDensity(apparatus, centre) - 1) < 1e-9, describe(apparatus))
      // At a band's edge half of the blurred light has fallen outside it
      assert.ok(Math.abs(bandDensity(apparatus, centre + side * bandHalfWidth) - 0.5) < 1e-6, describe(apparatus))
    }
    for (let i = 0; i <= 900; i++) {
      const across = -screenHalfWidth + i * 0.01
      const density = bandDensity(apparatus, across)
      const where = `${describe(apparatus)}, at ${across}`
      assert.ok(density >= 0 && density <= 1 + 1e-9, where)
      assert.ok(Math.abs(density - bandDensity(apparatus, -across)) < 1e-12, where)
    }
    assert.ok(bandDensity(apparatus, 0) < 1e-9, describe(apparatus))
    const outerEdge = bandCentre(apparatus, 1) + bandHalfWidth
    assert.ok(bandDensity(apparatus, (outerEdge + screenHalfWidth) / 2) < 1e-9, describe(apparatus))
  }
})

void test('the edges of a band are as soft as its blur', () => {
  // A sharp edge blurred by a bell curve falls away as the curve's own tail does. Half the light is left at the edge
  // itself, 15.87% of it one standard deviation of the blur beyond the edge and 2.28% two beyond, and as far inside
  // the edge as much is missing
  const tails: [number, number][] = [
    [1, 0.158655],
    [2, 0.02275],
  ]
  for (const apparatus of benches) {
    for (const side of sides) {
      // The band's outer edge, the one farther from the axis
      const edge = bandCentre(apparatus, side) + side * bandHalfWidth
      for (const [deviations, share] of tails) {
        const beyond = bandDensity(apparatus, edge + side * deviations * bandBlur)
        const inside = bandDensity(apparatus, edge - side * deviations * bandBlur)
        const where = `${describe(apparatus)}, band ${side}, ${deviations} from its edge`
        assert.ok(Math.abs(beyond - share) < 1e-6, `${where}: ${beyond} beyond`)
        assert.ok(Math.abs(inside - (1 - share)) < 1e-6, `${where}: ${inside} inside`)
      }
    }
  }
})

void test('blurring a band moves its light about but loses none', () => {
  // Two bands, each lit to 1 across its width before the blur
  for (const apparatus of benches) {
    const light = area((across) => bandDensity(apparatus, across), -screenHalfWidth, screenHalfWidth)
    assert.ok(Math.abs(light - 4 * bandHalfWidth) < 1e-3, `${describe(apparatus)}: ${light}`)
  }
})

void test('the error function matches its tables', () => {
  const table: [number, number][] = [
    [0, 0],
    [0.1, 0.112462916],
    [0.5, 0.5204998778],
    [1, 0.8427007929],
    [1.5, 0.9661051465],
    [2, 0.995322265],
    [3, 0.9999779095],
  ]
  for (const [x, expected] of table) {
    // The formula's own bound is 1.5e-7
    assert.ok(Math.abs(erf(x) - expected) < 2e-7, `erf(${x}) = ${erf(x)}`)
    // An odd function: a negative number's is its positive's, negated
    if (x > 0) assert.equal(erf(-x), -erf(x), `erf(${-x})`)
  }
  assert.ok(erf(6) <= 1 && erf(6) > 1 - 1e-12)
})
