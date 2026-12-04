import { screenDistance, sourceDistance } from '../experiment/bench.ts'

// The apparatus's sizes in the scene that more than one of its parts needs, beside the bench's own measurements, and
// where a bench point stands in the scene. A part's own sizes stay in its own component

// How high the optical axis runs above the bench's top, which is at the scene's height 0
export const beamHeight = 1.1

// The barrier's plate, a thin wall across the bench centred on the slits' plane: how thick it is along the bench,
// half its width across it, and how far its top edge stands above the axis. It stands on the bench's top and is low,
// so that the camera sees over it to where the two slits' waves meet
export const plateThickness = 0.08
export const plateHalfWidth = 4
export const plateTop = 0.9

// How far each slit reaches above the axis and below it
export const slitHalfHeight = 0.6

// The optical table the apparatus stands on: half its width across the bench, wide enough for the screen's stand;
// where its near and far edges are along the bench, a little past the laser's back at one end and the screen's stand
// at the other; and how thick it is below its top
export const benchHalfWidth = 5.2
export const benchNearEdge = -5.8
export const benchFarEdge = 6.9
export const benchThickness = 0.35

// Halfway down the bench, between the source and the screen
export const benchMiddle = (screenDistance - sourceDistance) / 2

// The tallest the apparatus stands, above the axis: the tops of the screen's posts, which the camera keeps in view
export const apparatusTop = 1.2

// How far along the bench the screen's face is, the side toward the slits: where the photons land. The screen stands
// behind it, and the dots and the wave's light on the screen a hair in front
export const screenFace = screenDistance

// Where a bench point stands in the scene, for a JSX position: across the bench is the scene's x, height is measured
// up from the axis, and along the bench runs toward the scene's negative z, so the source's end of the bench is at
// positive z and the screen's at negative
export function place(along: number, across: number, height: number): readonly [number, number, number] {
  return [across, beamHeight + height, -along]
}
