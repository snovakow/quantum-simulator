import { beamHalfHeight } from '../experiment/bench.ts'

// How the wave's light is shaped for the eye, in plain numbers. The wave's shaders shape it with nodes that mirror
// these functions one for one, so the two must be changed together

// The size of wave that glows at half the light a wave can reach. The glow levels off for a strong wave, so the weak
// wave behind the slits shows beside the strong one in front of them, while its crests, troughs and dark lines stay
// where the wave has them
export const halfLight = 0.22
// How narrow a crest's line of light is: the power its profile over a wavelength is raised to
export const crestSharpness = 3.5
// How brightly a trough glows beside a crest
export const troughLight = 0.18
// How many wavelengths a pixel spans where the crests' lines begin to give way to their average, and where they have
// given way to it wholly. Crowded closer than that into a pixel they would shimmer as they move
export const blurFrom = 0.25
export const blurTo = 0.6
// How far in from a sheet's two sides its light fades away, so that its edge is never seen
export const edgeFade = 0.5
// How bright the sheet's light is on the crest of a strong wave, against the light's own colour: under it, since the
// bloom adds to it, and the light must never pass its own colour and whiten
export const sheetBrightness = 0.9
// How bright the light standing in the slits and on the screen is where the wave is strong, against the light's own
// colour. It is drawn without crests, so it is set a little above the sheet's own light averaged over its crests and
// troughs, enough to stand out from the sheet it rises from
export const standingBrightness = 0.5

// How many points a crest's light is averaged over in a turn of the wave. The light repeats each turn, so even points
// average it all but exactly
const turnPoints = 256

// The smoothstep a shader has: 0 up to the first edge, 1 from the second, and an even S-shaped rise between
function smoothstep(from: number, to: number, value: number): number {
  const share = Math.min(Math.max((value - from) / (to - from), 0), 1)
  return share * share * (3 - 2 * share)
}

// How brightly the wave glows for its light, the squared size of the wave: from nothing for no light, in step with a
// weak wave, and levelling off toward 1 for a strong one
export function glow(light: number): number {
  return light / (light + halfLight * halfLight)
}

// A crest's line of light, for the cosine of the wave's phase: 1 on a crest, where the cosine is 1, and 0 in a trough
export function crestLight(cosine: number): number {
  return Math.max((1 + cosine) / 2, 0) ** crestSharpness
}

// A crest's line of light averaged over a whole turn of the wave: what a pixel shows that spans many crests
function averageOverTurn(): number {
  let sum = 0
  for (let i = 0; i < turnPoints; i++) sum += crestLight(Math.cos((2 * Math.PI * i) / turnPoints))
  return sum / turnPoints
}

// What a pixel that spans many crests shows of them
export const crestAverage = averageOverTurn()

// The light of the ripples at a point, as a share of the wave's glow: on a crest's line where the crests are far apart
// on the screen, their average where many crowd into a pixel, and over a trough's own dimmer glow. The span is how many
// wavelengths of path the pixel covers
export function rippleLight(cosine: number, span: number): number {
  const crest = crestLight(cosine)
  const lines = crest + (crestAverage - crest) * smoothstep(blurFrom, blurTo, span)
  return troughLight + (1 - troughLight) * lines
}

// How much of a sheet's light is left this far across the bench, for a sheet reaching this far either side of the
// axis: all of it, but for the last stretch before each side, over which it fades away
export function edgeLight(across: number, halfWidth: number): number {
  return 1 - smoothstep(halfWidth - edgeFade, halfWidth, Math.abs(across))
}

// How the beam's light is spread in height, above and below the axis: as the photons land, by the bell curve of the
// beam's half height, 1 on the axis
export function heightProfile(height: number): number {
  return Math.exp(-(height * height) / (2 * beamHalfHeight * beamHalfHeight))
}

// How brightly the sheet in the beam's plane shines at a point, against the light's own colour: the wave's glow, lit
// along its crests and faded toward the sheet's sides
export function sheetLight(light: number, cosine: number, span: number, across: number, halfWidth: number): number {
  return glow(light) * rippleLight(cosine, span) * edgeLight(across, halfWidth) * sheetBrightness
}

// How brightly the light standing in the slits and on the screen shines at a point this high above the axis, against
// the light's own colour: the wave's glow, spread in height by the beam's profile, so that it fades toward the ends of
// the slits and stands on the screen as tall as the photons land
export function standingLight(light: number, height: number): number {
  return glow(light) * heightProfile(height) * standingBrightness
}
