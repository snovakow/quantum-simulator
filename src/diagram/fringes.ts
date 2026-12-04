import { drawnWavelength, screenDistance, screenHalfWidth, type Apparatus } from '../experiment/bench.ts'

// Where the bright fringes fall on the screen: where the two slits' paths differ by a whole number of wavelengths, so
// that their waves arrive in step and reinforce. The diagram draws a faint line from between the slits to each

// The most fringes the screen can show: one for each whole wavelength by which the two paths can differ, either way,
// for the panel's shortest light and widest slits, with room to spare
export const mostFringes = 32

// Fills in where across the screen the bright fringes fall, from its left edge to its right, and returns how many
// there are. The points whose paths from the two slits differ by one length are a hyperbola with the slits as its
// foci; where it crosses the screen is worked out exactly, with half that length as the hyperbola's own half-axis
export function brightFringes(apparatus: Apparatus, fringes: Float64Array): number {
  const wavelength = drawnWavelength(apparatus)
  const focus = apparatus.slitSeparation / 2
  // The paths differ by less than the slits' separation everywhere, so a fringe's whole number of wavelengths does too
  const most = Math.min(Math.ceil((2 * focus) / wavelength), Math.floor((fringes.length - 1) / 2))
  let count = 0
  for (let order = -most; order <= most; order++) {
    const halfAxis = (Math.abs(order) * wavelength) / 2
    if (halfAxis >= focus) continue
    const spread = Math.sqrt(1 + (screenDistance * screenDistance) / (focus * focus - halfAxis * halfAxis))
    const across = Math.sign(order) * halfAxis * spread
    if (Math.abs(across) > screenHalfWidth) continue
    fringes[count] = across
    count++
  }
  return count
}
