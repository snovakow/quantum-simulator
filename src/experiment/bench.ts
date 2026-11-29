// The two-slit bench in plain numbers, with no three.js or React. Positions are measured on the bench's plane from the
// middle of the barrier: along runs down the optical axis, from the source at -sourceDistance to the screen at
// screenDistance, and across runs along the barrier, the way the slits are spaced. Heights are measured from the
// optical axis. The scene puts a bench point at world [across, beamHeight + height, -along], beamHeight being how high
// it draws the axis

// How far the source stands in front of the barrier, and the screen behind it
export const sourceDistance = 4
export const screenDistance = 6
// Half the screen's width, and half its height: no photon lands farther above or below the axis than that
export const screenHalfWidth = 4.5
export const screenHalfHeight = 1
// Each slit's width
export const slitWidth = 0.25
// How fast a packet travels, in bench units a second
export const waveSpeed = 3.5
// A packet's length: the standard deviation of its Gaussian envelope along its path
export const packetLength = 0.6
// How wide the source's beam is: the standard deviation of its Gaussian profile, in radians off the axis
export const beamSpread = 0.45
// The distances over which the wave from the source, and from a slit, falls to 1/sqrt(2) of its strength
export const sourceFalloff = 1
export const slitFalloff = 0.5
// How tall the beam is: the standard deviation of how far above or below the axis a photon lands
export const beamHalfHeight = 0.38
// How much larger than the slits their image on the screen is: a straight line from the source through a point of the
// barrier meets the screen this many times as far from the axis
export const magnification = 1 + screenDistance / sourceDistance

// How the bench is set up: the two measurements the panel can change
export interface Apparatus {
  // The distance between the two slits' centres, in bench units (the panel offers 0.8 to 2)
  slitSeparation: number
  // The light's wavelength in nanometres (the panel offers 400 to 700)
  wavelength: number
}

// The bench as the app opens with it
export const defaultApparatus: Apparatus = { slitSeparation: 1.2, wavelength: 550 }

// The wave is drawn enormously longer than light is, so that its crests can be seen: this many bench units for each
// nanometre, which draws green light of 550 nanometres a quarter of a unit long
export const benchUnitsPerNanometre = 0.25 / 550

// An apparatus's wavelength as it is drawn, in bench units
export function drawnWavelength(apparatus: Apparatus): number {
  return apparatus.wavelength * benchUnitsPerNanometre
}

// How far apart two points are that lie this far from each other along the bench and this far across it. Not
// Math.hypot, which in V8 makes a new array of its arguments on every call: the simulation measures a distance on
// every step, and makes no object as it goes
export function distance(along: number, across: number): number {
  return Math.sqrt(along * along + across * across)
}

// The path from the source to either slit's centre: the source is on the axis, so both are as far from it
export function pathToSlits(apparatus: Apparatus): number {
  return distance(sourceDistance, apparatus.slitSeparation / 2)
}
