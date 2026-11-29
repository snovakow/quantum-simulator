import { magnification, screenHalfWidth, slitWidth, type Apparatus } from './bench.ts'
import { screenIntensity, type Side } from './wave.ts'

// Where photons land across the screen: by the interference pattern when nothing watches the slits, and in two bands,
// the slits' own image, when a detector does

// How many cells the screen is divided into to tabulate the interference pattern: dozens to the narrowest fringe the
// panel can make, so every fringe keeps its shape
const cells = 1024

// How much a measured photon scatters as it lands: the standard deviation of a Gaussian blur across the screen, which
// softens the edges of the two bands
export const bandBlur = 0.05

// Half the width of each band: half a slit's width, as the source throws it on the screen
export const bandHalfWidth = (slitWidth / 2) * magnification

// How photons are spread across the screen
export interface Pattern {
  // How likely a photon is to land at a point across the screen, relative to its likeliest point (which is 1)
  density: (across: number) => number
  // The point across the screen that this share of photons land below, for a share from 0 to 1
  quantile: (share: number) => number
}

// The pattern unobserved photons build up. The screen's brightness is tabulated cell by cell and summed from the left
// edge, so that a number drawn evenly from 0 to 1 becomes a landing point, in each cell as often as that cell is
// bright
export function interferencePattern(apparatus: Apparatus): Pattern {
  // A copy, so the pattern stays the one for the bench it was worked out on whatever becomes of the caller's
  const bench: Apparatus = { slitSeparation: apparatus.slitSeparation, wavelength: apparatus.wavelength }
  const width = (2 * screenHalfWidth) / cells
  // The share of photons that land left of each cell, with the whole of them, 1, after the last
  const below = new Float64Array(cells + 1)
  for (let i = 0; i < cells; i++) {
    below[i + 1] = below[i] + screenIntensity(bench, -screenHalfWidth + (i + 0.5) * width)
  }
  const total = below[cells]
  for (let i = 1; i <= cells; i++) below[i] /= total
  // The axis is the screen's brightest point: the two paths to it are equal, so there the waves wholly reinforce
  const peak = screenIntensity(bench, 0)
  return {
    density: (across) => screenIntensity(bench, across) / peak,
    quantile: (share) => {
      const target = Math.min(Math.max(share, 0), 1)
      // A binary search for the last cell with no more than the target share to its left
      let first = 0
      let last = cells - 1
      while (first < last) {
        const middle = (first + last + 1) >> 1
        if (below[middle] <= target) first = middle
        else last = middle - 1
      }
      // Photons land evenly across a cell, so the point is as far through it as the target is through its share
      const cellShare = below[first + 1] - below[first]
      const through = cellShare > 0 ? (target - below[first]) / cellShare : 0
      // Rounding must not put a photon off the screen's right edge
      return Math.min(-screenHalfWidth + (first + through) * width, screenHalfWidth)
    },
  }
}

// Where a slit's band is centred across the screen
export function bandCentre(apparatus: Apparatus, side: Side): number {
  return ((side * apparatus.slitSeparation) / 2) * magnification
}

// Abramowitz and Stegun's formula 7.1.26 for the error function: the scale of its variable, and its five
// coefficients, from that variable's first power to its fifth
const erfScale = 0.3275911
const erfCoefficients: readonly number[] = [0.254829592, -0.284496736, 1.421413741, -1.453152027, 1.061405429]

// The error function, to within 1.5e-7 everywhere: closer than a curve drawn on a screen can show
export function erf(x: number): number {
  const size = Math.abs(x)
  const variable = 1 / (1 + erfScale * size)
  // The formula's polynomial, worked from its highest power down
  let polynomial = 0
  for (let i = erfCoefficients.length - 1; i >= 0; i--) polynomial = (polynomial + erfCoefficients[i]) * variable
  const tail = polynomial * Math.exp(-size * size)
  // The formula is for positive numbers; the function is odd, so a negative number's is its positive's, negated
  return x < 0 ? tail - 1 : 1 - tail
}

// A band's brightness at its own middle: a hair short of 1, since the band is much wider than its blur
const bandPeak = erf(bandHalfWidth / (bandBlur * Math.SQRT2))

// One slit's band at a point across the screen: a band lit evenly from edge to edge and then blurred, which makes it
// the difference of two error functions
function band(apparatus: Apparatus, side: Side, across: number): number {
  const offset = across - bandCentre(apparatus, side)
  const blur = bandBlur * Math.SQRT2
  return (erf((offset + bandHalfWidth) / blur) - erf((offset - bandHalfWidth) / blur)) / 2
}

// How likely a measured photon is to land at a point across the screen, relative to its likeliest point: the two
// slits' own image, thrown straight from the source onto the screen
export function bandDensity(apparatus: Apparatus, across: number): number {
  return (band(apparatus, -1, across) + band(apparatus, 1, across)) / bandPeak
}
