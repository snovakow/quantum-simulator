import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { screenDistance, screenHalfWidth, sourceDistance } from '../experiment/bench.ts'
import {
  apparatusTop,
  beamHeight,
  benchFarEdge,
  benchHalfWidth,
  benchNearEdge,
  benchThickness,
  place,
  plateHalfWidth,
  plateTop,
} from './layout.ts'

// Halfway down the bench, between the source and the screen
const benchMiddle = (screenDistance - sourceDistance) / 2

// What the camera looks at and turns about: the middle of the bench at the beam's height
export const orbitTarget = place(benchMiddle, 0, 0)
const target = new Vector3(...orbitTarget)

// The camera's view, 50 degrees from top to bottom
const fieldOfView = 50
// How steeply the opening view looks down on the bench, and how far round it stands from straight behind the source,
// toward positive across. Looking down this steeply, it sees the beam's plane behind the barrier, where the two slits'
// waves meet, which the barrier would hide from a lower view
const startElevation = MathUtils.degToRad(35)
const startTurn = MathUtils.degToRad(25)
// The way from the target to the camera in the opening view, one unit long
const startDirection = new Vector3(
  Math.sin(startTurn) * Math.cos(startElevation),
  Math.sin(startElevation),
  Math.cos(startTurn) * Math.cos(startElevation),
)
// How far from the target the camera stands before the window's size is known
const startDistance = 17

// The lowest the camera may look from, above the bench's plane through the target: any lower and the wave's sheet is
// seen edge on, and the camera would soon be under the table
export const lowestElevation = MathUtils.degToRad(12)
// The nearest the camera may come to the target. From the lowest view it stands this far above the beam, clear of
// the tops of the barrier and the screen, so it never comes inside the apparatus
export const nearestDistance = 6
// How much farther than the opening view a visitor may draw the camera back, keeping the bench a fair size in the
// room's dark
const farthestShare = 1.6

// Where the page's own controls lie over the canvas, in CSS pixels, which the opening view keeps the bench clear of,
// each a little more than the stylesheet lays out. In a landscape window: the HUD's row and caption along the bottom,
// and leva's panel at the top right. In a landscape window no taller than compactHeight, the stylesheet's compact
// HUD, lower. In a portrait one: the HUD's taller block along the bottom, and leva's panel folded to its title bar
// across the top
const landscapeControls = 130
const compactControls = 104
const compactHeight = 500
const landscapePanelWidth = 280
const landscapePanelHeight = 150
const portraitControls = 260
const portraitPanelHeight = 40
// How much room the opening view leaves between the bench and the window's edges or the controls, in CSS pixels
const framingMargin = 12
// How finely the opening view's distance is found, and the farthest it is looked for
const distanceStep = 0.25
const farthestOpening = 80

// The points the opening view keeps in sight: the table's four top corners and the underside of its near edge, the
// barrier's top ends, and the tops of the screen's posts
const framed = [
  place(benchNearEdge, -benchHalfWidth, -beamHeight),
  place(benchNearEdge, benchHalfWidth, -beamHeight),
  place(benchFarEdge, -benchHalfWidth, -beamHeight),
  place(benchFarEdge, benchHalfWidth, -beamHeight),
  place(benchNearEdge, -benchHalfWidth, -beamHeight - benchThickness),
  place(benchNearEdge, benchHalfWidth, -beamHeight - benchThickness),
  place(0, -plateHalfWidth, plateTop),
  place(0, plateHalfWidth, plateTop),
  place(screenDistance, -screenHalfWidth, apparatusTop),
  place(screenDistance, screenHalfWidth, apparatusTop),
].map((point) => new Vector3(...point))

// The Canvas's camera: near and far enough for the bench seen from as far back as a narrow window needs, starting
// behind the source, off to one side and well above it, and looking down the bench at the target
export const camera = {
  fov: fieldOfView,
  near: 0.1,
  far: 200,
  position: startDirection.clone().multiplyScalar(startDistance).add(target).toArray(),
}

// A camera of the same view as the page's, and the framed points as it sees them, in CSS pixels from the window's top
// left, which the framing below works out with. Made once, so that framing as the camera turns makes nothing new
const viewer = new PerspectiveCamera(fieldOfView)
const seen = framed.map(() => new Vector3())
// The way from the target to the page's camera, one unit long
const way = new Vector3()

// The room the page's controls leave for the bench in a window, in CSS pixels
interface FreeArea {
  // The highest and lowest the bench may reach in the window, counted down from its top
  top: number
  bottom: number
  // The left edge and underside of leva's panel at the top right, which the bench keeps out of
  panelLeft: number
  panelBottom: number
}

// The room the page's controls leave in the window the camera was last framed for, written over in place
const free: FreeArea = { top: 0, bottom: 0, panelLeft: 0, panelBottom: 0 }

// Works out the room the page's controls leave for the bench in a window this many CSS pixels wide and high
function findFreeArea(width: number, height: number): void {
  // A square window is portrait, as the stylesheet's orientation query counts it
  const portrait = height >= width
  const landscapeHud = height <= compactHeight ? compactControls : landscapeControls
  free.top = (portrait ? portraitPanelHeight : 0) + framingMargin
  free.bottom = height - (portrait ? portraitControls : landscapeHud) - framingMargin
  free.panelLeft = portrait ? width : width - landscapePanelWidth - framingMargin
  free.panelBottom = landscapePanelHeight + framingMargin
}

// Sees the framed points from this far along this way from the target, in a window this many CSS pixels wide and
// high, and gives how far the picture must be raised for them to sit midway between the controls at the top and those
// at the bottom, with the room between them already found for that window
function liftFrom(direction: Vector3, distance: number, width: number, height: number): number {
  viewer.aspect = width / height
  viewer.updateProjectionMatrix()
  viewer.position.copy(direction).multiplyScalar(distance).add(target)
  viewer.lookAt(target)
  viewer.updateMatrixWorld()
  let highest = Infinity
  let lowest = -Infinity
  for (let i = 0; i < framed.length; i++) {
    const point = seen[i].copy(framed[i]).project(viewer)
    point.set(((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height, 0)
    highest = Math.min(highest, point.y)
    lowest = Math.max(lowest, point.y)
  }
  return (highest + lowest) / 2 - (free.top + free.bottom) / 2
}

// The view the page opens with in a window of a given size
interface OpeningView {
  // How far the camera stands from the target
  distance: number
  // The farthest a visitor may draw the camera back
  farthest: number
}

// The opening view for a window this many CSS pixels wide and high: the nearest distance, in the opening direction,
// from which the whole bench and what stands on it fits between the page's controls, once the picture is raised to
// sit midway between them
export function openingView(width: number, height: number): OpeningView {
  const fallback = { distance: startDistance, farthest: startDistance * farthestShare }
  if (width < 1 || height < 1) return fallback
  findFreeArea(width, height)
  for (let distance = nearestDistance; distance <= farthestOpening; distance += distanceStep) {
    const lift = liftFrom(startDirection, distance, width, height)
    const fits = seen.every(
      ({ x, y }) =>
        x >= framingMargin &&
        x <= width - framingMargin &&
        y - lift >= free.top &&
        y - lift <= free.bottom &&
        !(x >= free.panelLeft && y - lift <= free.panelBottom),
    )
    if (fits) return { distance, farthest: distance * farthestShare }
  }
  return fallback
}

// How far the picture must be raised, in CSS pixels, for the bench seen from where the camera is now to sit midway
// between the page's controls, as it would at the opening distance. It follows the camera's turning, so the bench
// stays between the controls from above as from low down, and not its zoom, so the picture never slides as it zooms
export function liftFor(position: Vector3, openingDistance: number, width: number, height: number): number {
  if (width < 1 || height < 1) return 0
  findFreeArea(width, height)
  way.copy(position).sub(target).normalize()
  return liftFrom(way, openingDistance, width, height)
}

// Puts a camera this far from the target in the opening view's direction
export function placeAtOpening(position: Vector3, distance: number): void {
  position.copy(startDirection).multiplyScalar(distance).add(target)
}

// Moves a camera along its line to the target, to this many times as far from it as it was
export function scaleDistance(position: Vector3, share: number): void {
  position.sub(target).multiplyScalar(share).add(target)
}
