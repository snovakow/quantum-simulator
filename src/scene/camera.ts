import { MathUtils, PerspectiveCamera, Vector2, Vector3 } from 'three'
import { screenDistance, screenHalfWidth, sourceDistance } from '../experiment/bench.ts'
import { type View } from '../store.ts'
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

// Where the page's own controls and the diagram lie over the canvas, in CSS pixels, which the opening view keeps the
// bench clear of: each as the page's stylesheet lays it out, or a little more, so the two change together. A window
// is portrait, landscape, or compact: landscape but as short as a phone on its side. First, the lower edge of the
// view switch at the top centre: in a landscape window; in a compact one, where its buttons are shorter; and in a
// portrait one, where it stands under leva's panel folded to its title bar
const viewsBottom = 64
const compactViewsBottom = 60
const portraitViewsBottom = 105
// The room the HUD takes along the bottom across the window's width: its caption over one row of controls in a
// landscape window, the same, smaller, in a compact one, and a taller block in a portrait one. A landscape window
// narrower than the first number below wraps the row of controls in two, and soon the caption onto two lines
const landscapeControls = 130
const narrowLandscape = 903
const narrowLandscapeControls = 200
const compactControls = 104
const portraitControls = 260
// The tallest a landscape window may be and still count as compact
const compactHeight = 500
// The room leva's panel takes at the top right of a landscape window, open. In a compact or portrait window it starts
// folded to its title bar, above the view switch's lower edge
const panelRoom = 290
const panelHeight = 150
// The diagram's panel beside the scene in a landscape window, docked at the bottom left: its share of the window's
// width, the widest it grows, and how many times as wide as it is tall it is. In a compact window it is as tall as the
// room between the view switch and the HUD's row allows, and in a portrait one it is a strip across the bottom, no
// taller than its share of the window's height
const diagramShare = 0.46
const diagramWidest = 600
const diagramAspect = 16 / 10
const stripShare = 0.3
// The room the HUD takes along the bottom to the right of the diagram in a landscape window, where its column is
// narrower and it is taller: its caption on two lines over two rows of controls, or over three in a window narrower
// than the first, and on three lines over three rows in a window narrower than the second
const narrowBesideDiagram = 1130
const narrowestBesideDiagram = 940
const besideDiagramControls = 200
const narrowBesideDiagramControls = 256
const narrowestBesideDiagramControls = 276
// The stylesheet's gutter at the window's edges, and its gap between neighbours
const gutter = 16
const gap = 8
// How much room the opening view leaves between the bench and the window's edges, the controls or the diagram, in CSS
// pixels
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

// The room the page's controls and the diagram leave for the bench in a window, in CSS pixels from its top left
interface FreeArea {
  // The box the bench is framed in: the picture is moved to sit in its middle, and the opening view keeps it inside
  left: number
  top: number
  right: number
  bottom: number
  // The left edge, right edge and underside of leva's panel at the top right, which the bench keeps out of where the
  // box reaches beside it; the panel has no width where the box clears it
  panelLeft: number
  panelRight: number
  panelBottom: number
}

// The room the page's controls and the diagram leave in the window the camera was last framed for, written over in
// place
const free: FreeArea = { left: 0, top: 0, right: 0, bottom: 0, panelLeft: 0, panelRight: 0, panelBottom: 0 }

// Works out the room the page's controls and the diagram leave for the bench in a window this many CSS pixels wide
// and high, showing this view. The diagram alone is framed for as the scene alone is, since the controls over the
// window are the same. The scene is hidden then, and the camera is moved again for whichever view shows it next
function findFreeArea(width: number, height: number, view: View): void {
  // A square window is portrait, as the stylesheet's orientation query counts it
  const portrait = height >= width
  const compact = !portrait && height <= compactHeight
  const besideDiagram = view === 'both'
  free.left = framingMargin
  free.right = width - framingMargin
  free.panelLeft = width
  free.panelRight = width
  free.panelBottom = 0
  if (portrait) {
    const strip = besideDiagram ? Math.min((width - 2 * gutter) / diagramAspect, height * stripShare) + gap : 0
    free.top = portraitViewsBottom + framingMargin
    free.bottom = height - portraitControls - strip - framingMargin
  } else if (compact) {
    // The diagram's height is what the view switch and the HUD's row leave, so its width follows from that
    const diagramHeight = height - compactViewsBottom - compactControls - 2 * gap
    const diagramWidth = Math.min(width * diagramShare, diagramWidest, diagramHeight * diagramAspect)
    free.top = compactViewsBottom + framingMargin
    free.bottom = height - compactControls - framingMargin
    if (besideDiagram) free.left = gutter + diagramWidth + framingMargin
  } else if (besideDiagram) {
    // The room to the right of the diagram is narrow enough that leva's panel overhangs much of it, so the bench is
    // framed under the panel rather than beside it
    let controls = besideDiagramControls
    if (width < narrowBesideDiagram) controls = narrowBesideDiagramControls
    if (width < narrowestBesideDiagram) controls = narrowestBesideDiagramControls
    free.left = gutter + Math.min(width * diagramShare, diagramWidest) + framingMargin
    free.top = panelHeight + framingMargin
    free.bottom = height - controls - framingMargin
  } else {
    free.top = viewsBottom + framingMargin
    free.bottom = height - (width < narrowLandscape ? narrowLandscapeControls : landscapeControls) - framingMargin
    free.panelLeft = width - panelRoom - framingMargin
    free.panelBottom = panelHeight + framingMargin
  }
}

// Sees the framed points from this far along this way from the target, in a window this many CSS pixels wide and
// high, and gives in offset how far the picture must be moved, left and up, for them to sit in the middle of the room
// already found for that window
function offsetFrom(direction: Vector3, distance: number, width: number, height: number, offset: Vector2): void {
  viewer.aspect = width / height
  viewer.updateProjectionMatrix()
  viewer.position.copy(direction).multiplyScalar(distance).add(target)
  viewer.lookAt(target)
  viewer.updateMatrixWorld()
  let leftmost = Infinity
  let rightmost = -Infinity
  let highest = Infinity
  let lowest = -Infinity
  for (let i = 0; i < framed.length; i++) {
    const point = seen[i].copy(framed[i]).project(viewer)
    point.set(((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height, 0)
    leftmost = Math.min(leftmost, point.x)
    rightmost = Math.max(rightmost, point.x)
    highest = Math.min(highest, point.y)
    lowest = Math.max(lowest, point.y)
  }
  offset.set(
    (leftmost + rightmost) / 2 - (free.left + free.right) / 2,
    (highest + lowest) / 2 - (free.top + free.bottom) / 2,
  )
}

// Whether the bench's outline, the least convex shape about the framed points as seen, moved by this offset, keeps
// clear of leva's panel. Two convex shapes are apart exactly when some line parts them: the panel's own edges, or the
// side of the outline that faces it, which is a line through two of the points
function clearOfPanel(offset: Vector2): boolean {
  let leftOfPanel = true
  let belowPanel = true
  for (const { x, y } of seen) {
    if (x - offset.x >= free.panelLeft) leftOfPanel = false
    if (y - offset.y <= free.panelBottom) belowPanel = false
  }
  if (leftOfPanel || belowPanel) return true
  for (let i = 0; i < seen.length; i++) {
    for (let j = i + 1; j < seen.length; j++) {
      // Across the line through the two points
      const acrossX = seen[j].y - seen[i].y
      const acrossY = seen[i].x - seen[j].x
      let pointsLeast = Infinity
      let pointsMost = -Infinity
      for (const { x, y } of seen) {
        const along = (x - offset.x) * acrossX + (y - offset.y) * acrossY
        pointsLeast = Math.min(pointsLeast, along)
        pointsMost = Math.max(pointsMost, along)
      }
      // The panel's corners, from its left edge to its right and from the window's top edge to the panel's underside
      const panelLeast =
        Math.min(free.panelLeft * acrossX, free.panelRight * acrossX) + Math.min(0, free.panelBottom * acrossY)
      const panelMost =
        Math.max(free.panelLeft * acrossX, free.panelRight * acrossX) + Math.max(0, free.panelBottom * acrossY)
      if (panelMost <= pointsLeast || panelLeast >= pointsMost) return true
    }
  }
  return false
}

// The view the page opens with in a window of a given size
interface OpeningView {
  // How far the camera stands from the target
  distance: number
  // The farthest a visitor may draw the camera back
  farthest: number
}

// The offset the opening view is worked out with, written over in place
const openingOffset = new Vector2()

// The opening view for a window this many CSS pixels wide and high, showing this view: the nearest distance, in the
// opening direction, from which the whole bench and what stands on it fits in the room the page's controls and the
// diagram leave, once the picture is moved to sit in the middle of it
export function openingView(width: number, height: number, view: View): OpeningView {
  const fallback = { distance: startDistance, farthest: startDistance * farthestShare }
  if (width < 1 || height < 1) return fallback
  findFreeArea(width, height, view)
  for (let distance = nearestDistance; distance <= farthestOpening; distance += distanceStep) {
    offsetFrom(startDirection, distance, width, height, openingOffset)
    const fits = seen.every(
      ({ x, y }) =>
        x - openingOffset.x >= free.left &&
        x - openingOffset.x <= free.right &&
        y - openingOffset.y >= free.top &&
        y - openingOffset.y <= free.bottom,
    )
    if (fits && clearOfPanel(openingOffset)) return { distance, farthest: distance * farthestShare }
  }
  return fallback
}

// How far the picture must be moved, left and up in CSS pixels, for the bench seen from where the camera is now to
// sit in the middle of the room the page leaves it, as it would at the opening distance, given in offset. It follows
// the camera's turning, so the bench stays in its place from above as from low down, and not its zoom, so the picture
// never slides as it zooms
export function offsetFor(
  position: Vector3,
  openingDistance: number,
  width: number,
  height: number,
  view: View,
  offset: Vector2,
): void {
  if (width < 1 || height < 1) {
    offset.set(0, 0)
    return
  }
  findFreeArea(width, height, view)
  way.copy(position).sub(target).normalize()
  offsetFrom(way, openingDistance, width, height, offset)
}

// Puts a camera this far from the target in the opening view's direction
export function placeAtOpening(position: Vector3, distance: number): void {
  position.copy(startDirection).multiplyScalar(distance).add(target)
}

// Moves a camera along its line to the target, to this many times as far from it as it was
export function scaleDistance(position: Vector3, share: number): void {
  position.sub(target).multiplyScalar(share).add(target)
}
