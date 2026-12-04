import { Color, SRGBColorSpace, Vector2, Vector4 } from 'three'
import { renderGroup, uniform, uniformArray } from 'three/tsl'
import { drawnWavelength, pathToSlits, slitWidth, type Apparatus } from '../experiment/bench.ts'
import { wavelengthColour } from '../experiment/colour.ts'
import { maxInFlight, type Photon } from '../experiment/simulation.ts'
import { sourceWave, waveNumber } from '../experiment/wave.ts'
import { clearRow, writeRow, type PacketRow } from './packets.ts'

// The uniforms the scene's shaders share. Each is in the render group, which three refreshes once a render for every
// material that reads it: several materials read each, and in an object's own group some of them would miss a change

// The light's colour, which every part that shows the experiment's light glows in
export const lightColour = uniform(new Color()).setGroup(renderGroup)

// The bench's time and the ripples' turn are kept as a vector's two numbers, which are written in place, where a
// number set on a uniform of its own would be boxed anew every frame
const clock = uniform(new Vector2()).setGroup(renderGroup)

// The bench's time, in seconds on the simulation's clock, which the shaders time what they draw by
export const benchTime = clock.x

// The angle every packet's ripples have turned through, from 0 up to a whole turn: a crest lies wherever the wave
// number times the path, less this, is a whole number of turns. It is worked out on the CPU, where the time is exact
// enough to keep it true after hours, and not from the time in a shader
export const rippleTurn = clock.y

// The bench's measurements as the wave's shaders take them, set whenever the panel changes the bench, so that what is
// the same at every point is worked out once and not for each pixel
export const benchUniforms = {
  // How far the wave's phase turns in each unit of its path, and its wavelength as it is drawn
  waveNumber: uniform(0).setGroup(renderGroup),
  wavelength: uniform(0).setGroup(renderGroup),
  // Half the distance between the slits' centres, and the path from the source to the centre of either
  halfSeparation: uniform(0).setGroup(renderGroup),
  pathToSlits: uniform(0).setGroup(renderGroup),
  // How strong the source's wave is at either slit, where each slit's own wave starts as strong
  slitStrength: uniform(0).setGroup(renderGroup),
  // What the sine of an angle off a slit's axis is multiplied by to say how much of the slit's light cancels that way:
  // pi times the slit's width over the wavelength
  spreadScale: uniform(0).setGroup(renderGroup),
}

// Each photon in flight as the numbers its wave is drawn from, one row for each in two tables of vectors: how far its
// packet has travelled, whether its wave passes the barrier, how much its light weighs and how narrow its collapse's
// window is; and the point it collapses to, across, along and in height. The vectors are written in place each frame
const packetVectors = Array.from({ length: maxInFlight }, () => new Vector4())
const centreVectors = Array.from({ length: maxInFlight }, () => new Vector4())
export const packetRows = uniformArray<'vec4'>(packetVectors, 'vec4').setGroup(renderGroup)
export const packetCentres = uniformArray<'vec4'>(centreVectors, 'vec4').setGroup(renderGroup)

// One row's numbers, worked out here before they are copied into the tables, so that writing them makes nothing new
const row: PacketRow = {
  travelled: 0,
  behind: 0,
  weight: 0,
  narrowing: 0,
  centreAcross: 0,
  centreAlong: 0,
  centreHeight: 0,
}

// Sets the light's colour from its wavelength in nanometres. The colour comes as a display shows it, so three is told
// it is sRGB
export function setLightColour(wavelength: number): void {
  const [red, green, blue] = wavelengthColour(wavelength)
  lightColour.value.setRGB(red, green, blue, SRGBColorSpace)
}

// Sets the bench's measurements the wave's shaders take, for an apparatus
export function setBench(apparatus: Apparatus): void {
  const halfSeparation = apparatus.slitSeparation / 2
  benchUniforms.waveNumber.value = waveNumber(apparatus)
  benchUniforms.wavelength.value = drawnWavelength(apparatus)
  benchUniforms.halfSeparation.value = halfSeparation
  benchUniforms.pathToSlits.value = pathToSlits(apparatus)
  benchUniforms.slitStrength.value = sourceWave(0, halfSeparation).strength
  benchUniforms.spreadScale.value = (Math.PI * slitWidth) / drawnWavelength(apparatus)
}

// Sets the bench's time for the frame being drawn, in seconds on the simulation's clock
export function setBenchTime(time: number): void {
  clock.value.x = time
}

// Sets the ripples' turn for the frame being drawn
export function setRippleTurn(turn: number): void {
  clock.value.y = turn
}

// Writes the tables for the photons in flight at a time on the bench's clock: a row for each, in the order they left,
// and after them rows that draw nothing
export function setPackets(photons: readonly Photon[], time: number): void {
  for (let i = 0; i < maxInFlight; i++) {
    if (i < photons.length) writeRow(row, photons[i], time)
    else clearRow(row)
    packetVectors[i].set(row.travelled, row.behind, row.weight, row.narrowing)
    centreVectors[i].set(row.centreAcross, row.centreAlong, row.centreHeight, 0)
  }
}
