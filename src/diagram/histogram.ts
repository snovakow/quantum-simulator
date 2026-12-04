import { screenHalfWidth } from '../experiment/bench.ts'
import { binCount } from '../experiment/simulation.ts'

// The histogram of where photons have landed, beside the screen, and the curve of where they are expected to land
// drawn over it. The curve is the count each bin is expected to hold for the photons landed so far, which neither of
// the simulation's patterns is, as each is 1 at its likeliest point; while only a few have landed, it is drawn for
// more, so the bars grow into it as the photons pile up

// How many points the curve is drawn through in the width of a bin
export const samplesPerBin = 4
// How many points the curve is drawn through in all, across the screen from its left edge to its right
export const sampleCount = binCount * samplesPerBin
// The fewest photons the curve is drawn for. Until as many have landed it keeps the size it has before the first
// landing, and the first few bars stand well short of the full width, rather than each reaching it over a curve too
// small to read
export const fewestDrawnFor = 100

// How photons are expected to spread across the screen, worked out once for each setting of the bench and the
// detector
export interface Expected {
  // How likely a photon is to land at each of the curve's points, against its likeliest point
  density: Float64Array
  // All those likelihoods added up, which sets how many photons land near each point
  total: number
  // The largest of them
  peak: number
}

// The arrays the curve is worked out into, made once for the diagram's life
export function createExpected(): Expected {
  return { density: new Float64Array(sampleCount), total: 0, peak: 0 }
}

// How far across the screen one of the curve's points is: the middle of its share of a bin
export function sampleAcross(sample: number): number {
  return -screenHalfWidth + ((sample + 0.5) * (2 * screenHalfWidth)) / sampleCount
}

// Works the curve out for how likely a photon is to land at each point across the screen
export function fillExpected(expected: Expected, density: (across: number) => number): void {
  let total = 0
  let peak = 0
  for (let i = 0; i < sampleCount; i++) {
    const value = density(sampleAcross(i))
    expected.density[i] = value
    total += value
    peak = Math.max(peak, value)
  }
  expected.total = total
  expected.peak = peak
}

// How many photons a bin is expected to hold about one of the curve's points, for this many landed
export function expectedCount(expected: Expected, sample: number, landed: number): number {
  return expected.total > 0 ? (landed * expected.density[sample] * samplesPerBin) / expected.total : 0
}

// How many photons the curve is drawn for, when this many have landed
function drawnFor(landed: number): number {
  return Math.max(landed, fewestDrawnFor)
}

// The count the histogram's full width stands for: its tallest bin's, or the curve's peak if that is higher, so that
// neither runs past the histogram's edge
export function fullCount(expected: Expected, bins: Uint32Array, landed: number): number {
  let tallest = 0
  for (let i = 0; i < bins.length; i++) tallest = Math.max(tallest, bins[i])
  const peak = expected.total > 0 ? (drawnFor(landed) * expected.peak * samplesPerBin) / expected.total : 0
  return Math.max(tallest, peak)
}

// How far across the histogram's width the curve reaches at one of its points: the count expected there, against the
// full width's
export function curveShare(expected: Expected, sample: number, landed: number, full: number): number {
  return full > 0 ? expectedCount(expected, sample, drawnFor(landed)) / full : 0
}
