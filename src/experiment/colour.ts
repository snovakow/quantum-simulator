// The wavelengths, in nanometres, between which the light is drawn at its full brightness. Outside them it fades, as
// the eye's own sight of it does
const brightFrom = 440
const brightTo = 645
// The ends of what the panel offers, where the light is at its dimmest
const violetEnd = 400
const redEnd = 700
// How bright the light is at those ends and beyond: dim, but never so dim that the wave can't be seen
const dimmest = 0.35

// The light's hue at full brightness, by the usual approximation of the visible spectrum: straight lines from violet
// through blue, cyan, green, yellow and orange to red
function hue(nanometres: number): [number, number, number] {
  // Violet to blue, as the red drains away; shorter than 380 is as violet as light gets
  if (nanometres < 440) return [Math.min((440 - nanometres) / 60, 1), 0, 1]
  // Blue to cyan, as the green comes up
  if (nanometres < 490) return [0, (nanometres - 440) / 50, 1]
  // Cyan to green, as the blue drains away
  if (nanometres < 510) return [0, 1, (510 - nanometres) / 20]
  // Green to yellow, as the red comes up
  if (nanometres < 580) return [(nanometres - 510) / 70, 1, 0]
  // Yellow through orange to red, as the green drains away
  if (nanometres < 645) return [1, (645 - nanometres) / 65, 0]
  return [1, 0, 0]
}

// How brightly light of a wavelength is drawn, from 1 across the middle of the spectrum down to the dimmest at its
// ends. From 645 nanometres up the hue is one red, so there the fading is all that tells one wavelength from the next
function brightness(nanometres: number): number {
  if (nanometres >= brightFrom && nanometres <= brightTo) return 1
  const fromEnd =
    nanometres < brightFrom
      ? (nanometres - violetEnd) / (brightFrom - violetEnd)
      : (redEnd - nanometres) / (redEnd - brightTo)
  return dimmest + (1 - dimmest) * Math.max(fromEnd, 0)
}

// The colour of light of a wavelength in nanometres, as the red, green and blue a display shows, each from 0 to 1
export function wavelengthColour(nanometres: number): readonly [number, number, number] {
  const [red, green, blue] = hue(nanometres)
  const bright = brightness(nanometres)
  return [red * bright, green * bright, blue * bright]
}
