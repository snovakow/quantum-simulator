import { screenDistance, screenHalfWidth, sourceDistance } from '../experiment/bench.ts'

// Where the diagram's parts go in its box. The bench is drawn from above at one scale both ways, so that the wave's
// arcs stay round: the source at the left, the screen at the right, and the histogram of landings beside the screen,
// with a row of labels above the bench and one below. Everything is in the box's own pixels, the CSS pixels the page
// lays it out in, with x running right and y down

// How far from the box's edges anything is drawn, in pixels
const margin = 10
// How much room is left behind the source for the laser drawn there, in bench units
export const sourceRoom = 0.8
// The near and far ends of the bench as it is drawn: from behind the laser to the screen
export const benchFrom = -sourceDistance - sourceRoom
export const benchTo = screenDistance
// The gap between the screen and its histogram, in bench units
const histogramGap = 0.35
// The narrowest and widest the histogram is drawn, in bench units. A box wider than the bench needs gives the spare
// room to the histogram, up to the widest, so its bars and curve are easier to read
const histogramLeast = 1.8
const histogramMost = 4
// The smallest and largest the labels are drawn, in pixels, and how many of them the box's shorter side is worth: they
// grow with the box, but never so small that they can't be read
const smallestFont = 11
const largestFont = 15
const fontsInBox = 28
// How tall a row of labels is, for the size of its letters
const rowHeight = 1.6

// Which way across the bench runs on the page. The diagram looks down on the bench from above, with the light running
// to the right: the slit at negative across, on the left of a photon's way, is then at the top, as it is on the left
// of the scene looking down the bench from behind the source
const acrossDown = 1

// Where the diagram's parts go in a box of one size
export interface DiagramLayout {
  // The box's size, in pixels
  width: number
  height: number
  // How many pixels a bench unit is drawn
  scale: number
  // Where the middle of the barrier is in the box: the bench's point at no distance along and none across
  originX: number
  originY: number
  // Where the histogram's bars start, beside the screen, and how far they reach at the longest, in pixels
  histogramLeft: number
  histogramWidth: number
  // How big the labels' letters are, in pixels
  fontSize: number
  // Where the baselines of the row of labels above the bench and the row below it are
  topRow: number
  bottomRow: number
}

// A number, held to no less than one bound and no more than another
function clamp(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most)
}

// Lays the diagram out in a box of this size: the bench as large as both the box's height and its width let it be,
// with the labels above and below it and the histogram beside it, all centred in the box. A box too small to hold
// anything gives a scale of 0, which draws nothing
export function fitDiagram(width: number, height: number): DiagramLayout {
  const fontSize = clamp(Math.round(Math.min(width, height) / fontsInBox), smallestFont, largestFont)
  const row = fontSize * rowHeight
  const benchLength = benchTo - benchFrom + histogramGap
  const byHeight = (height - 2 * margin - 2 * row) / (2 * screenHalfWidth)
  const byWidth = (width - 2 * margin) / (benchLength + histogramLeast)
  const scale = Math.max(Math.min(byHeight, byWidth), 0)
  const histogram = scale > 0 ? clamp((width - 2 * margin) / scale - benchLength, histogramLeast, histogramMost) : 0
  const left = (width - (benchLength + histogram) * scale) / 2
  const originX = left - benchFrom * scale
  const originY = height / 2
  const halfHeight = screenHalfWidth * scale
  return {
    width,
    height,
    scale,
    originX,
    originY,
    histogramLeft: originX + (screenDistance + histogramGap) * scale,
    histogramWidth: histogram * scale,
    fontSize,
    // The rows sit against the bench, the top one's letters just above it and the bottom one's just below
    topRow: originY - halfHeight - (row - fontSize),
    bottomRow: originY + halfHeight + row - (row - fontSize) / 2,
  }
}

// Where a point this far along the bench is drawn across the box
export function pageX(layout: DiagramLayout, along: number): number {
  return layout.originX + along * layout.scale
}

// Where a point this far across the bench is drawn down the box
export function pageY(layout: DiagramLayout, across: number): number {
  return layout.originY + acrossDown * across * layout.scale
}

// The angle on the page at which a point lies from a centre, for the angle from the bench's axis at which it lies on
// the bench. The page's angles turn the way its y runs
export function pageAngle(angle: number): number {
  return acrossDown * angle
}
