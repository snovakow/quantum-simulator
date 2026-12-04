import { Vector2 } from 'three'
import { color, exp, renderGroup, step, uniform } from 'three/tsl'
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { benchTime, lightColour } from './light.ts'

// What glows on the apparatus: the ring round the laser's aperture, and each detector head's lamp and status light.
// Each is black, lit by nothing, and shines only by what it emits, which is what the bloom makes glow. A flash is timed
// on the GPU from the bench's clock and the moment it was struck, which its part writes each frame

// A moment long before the bench's clock began, which a part writes as its flash's moment until it has one: the
// flash is long over by then, and the number stays finite on the GPU
export const longAgo = -1000

// How long a flash takes to fade to about a third of its brightness, in seconds on the bench's clock
const flashTime = 0.14
// The finish of what glows: a glassy one, so an unlit lamp reads as a dark bead under the key light
const glassRoughness = 0.25
// How bright the laser's ring glows between photons, and how much brighter as one leaves
const ringGlow = 0.45
const ringFlash = 2.5
// How bright a detector's lamp is at the peak of its flash
const lampFlash = 3
// A switched-on detector's status light: a small, steady amber light, apart from the experiment's own colour. It is
// the amber the page's detector switch and the diagram's detector marks turn while the detector is on, so the switch,
// the marks and the heads read as one thing
const statusColour = '#ffb347'
const statusBrightness = 1

// Whether the detector is on, as 1 or 0, which every lamp and status light reads. In the render group, since several
// materials read it, and in an object's own group some of them would miss a change
const detectorOn = uniform(0).setGroup(renderGroup)

// Switches the detector heads' lights on or off with the detector
export function setDetectorLights(on: boolean): void {
  detectorOn.value = on ? 1 : 0
}

// How bright a flash is at this moment on the bench's clock: at its peak the moment it is struck, fading after, and
// nothing before
function flashFrom(struck: Node<'float'>): Node<'float'> {
  const age = benchTime.sub(struck)
  return step(0, age).mul(exp(age.max(0).div(-flashTime)))
}

// A black glassy material for something that glows
function glowing(): MeshStandardNodeMaterial {
  return new MeshStandardNodeMaterial({ color: '#000000', roughness: glassRoughness, metalness: 0 })
}

// Makes the ring round the laser's aperture: it glows softly in the light's colour, and flashes as each photon
// leaves. The moment the newest photon left is written into the first number of its uniform, in place
export function createSourceRing() {
  const left = uniform(new Vector2(longAgo, 0))
  const material = glowing()
  material.emissiveNode = lightColour.mul(flashFrom(left.x).mul(ringFlash).add(ringGlow))
  return { material, left }
}

// Makes a detector head's lamp: dark while the detector is off, and on, unlit until a photon is found at its slit,
// when it flashes in the light's colour. The moment of the last find is written into the first number of its uniform,
// in place
export function createDetectorLamp() {
  const found = uniform(new Vector2(longAgo, 0))
  const material = glowing()
  material.emissiveNode = lightColour.mul(flashFrom(found.x).mul(detectorOn).mul(lampFlash))
  return { material, found }
}

// Makes a detector head's status light, which shines steadily while the detector is on
export function createStatusLight(): MeshStandardNodeMaterial {
  const material = glowing()
  material.emissiveNode = color(statusColour).mul(detectorOn.mul(statusBrightness))
  return material
}
