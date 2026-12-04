import {
  drawnWavelength,
  magnification,
  pathToSlits,
  screenDistance,
  screenHalfWidth,
  slitWidth,
  sourceDistance,
  type Apparatus,
} from '../experiment/bench.ts'
import { wavelengthColour } from '../experiment/colour.ts'
import { bandDensity, interferencePattern } from '../experiment/pattern.ts'
import {
  collapseTime,
  hitCapacity,
  particleAcross,
  particleAlong,
  particleFlying,
} from '../experiment/simulation.ts'
import { carrierTurn } from '../experiment/wave.ts'
import { plateHalfWidth } from '../scene/layout.ts'
import { simulation } from '../simulation.ts'
import { useExperiment } from '../store.ts'
import { brightFringes, mostFringes } from './fringes.ts'
import {
  createExpected,
  curveShare,
  fillExpected,
  fullCount,
  sampleAcross,
  sampleCount,
  type Expected,
} from './histogram.ts'
import { pageAngle, pageX, pageY, type DiagramLayout } from './layout.ts'
import {
  arcOpacity,
  createPackets,
  fillPackets,
  firstCrest,
  packetReach,
  packetsLight,
  slitStart,
  slitStrength,
  sourceStrength,
  type Packets,
  type SlitStart,
} from './wavefronts.ts'

// The diagram drawn on its canvas from the simulation, each frame: the bench from above in quiet grey line art, and
// the experiment's light on it in the light's own colour. Everything is drawn in the box's own pixels, which the
// context is scaled to from the canvas's

// The hardware's lines and fills, the labels' letters, and the faint guides that explain the pattern
const hardwareColour = '#8d97ab'
const hardwareFill = '#1a2030'
const labelColour = '#c9d1df'
const guideColour = '#8d97ab'
// The amber of a switched-on detector, as on the page's switch and the scene's detector heads
const measuredColour = '#ffb347'
// The curve of where photons are expected to land, pale over the bars in the light's colour
const curveColour = '#eef2f8'
// The bright core of a flying particle, paler than the light's colour, as the scene draws it
const coreColour = '#ffffff'

// How long a piece of an arc is drawn at most, in pixels, and in angle: each piece takes the light at its middle, so
// an arc fades along its length in steps too small to see
const piecePixels = 7
const widestPiece = Math.PI / 24
// How many steps of opacity the arcs are drawn in. Neighbouring pieces in the same step are drawn as one arc, and a
// family's arcs in the same step are stroked together as one path: a stroke for each would be thousands a frame, more
// than a large canvas is drawn in time
const opacitySteps = 20
// How many runs of arcs there is room for at first, before a frame that needs more doubles the room
const firstRuns = 1024
// How far either side of the axis the source's arcs are drawn: past this angle the beam's light is under a thousandth
// of the axis's
const beamReach = 1.2
// How thick an arc's line is, as a share of the wavelength as it is drawn, within the thinnest and thickest in pixels
const arcThickness = 0.25
const thinnestArc = 0.6
const thickestArc = 1.6

// How big a photon's dot is, as a share of a bench unit, within the smallest and largest in pixels
const dotSize = 0.07
const smallestDot = 2
const largestDot = 4
// How far a dot's ring spreads as the collapse ends, in dots' radii, and how long it takes, in seconds
const ringSpread = 4
const ringTime = 0.45
// How long a dot on the screen takes to fade to about a third of its brightness once its collapse is over, and how
// long it is drawn at all, in seconds. The histogram keeps the count; the dots only show where the newest landed
const screenFade = 1.2
const screenShown = 4
// The most of the newest hits drawn as dots, enough for a whole burst
const newestHits = 600
// How long the bead a measured photon's wave collapses to at its slit takes to fade, in seconds: soon, as its
// particle has flown on from it
const slitFade = 0.35
// How far back along its flight a particle's tail reaches, as the time it took to fly that far, in seconds
const trailTime = 0.15
// A flying particle: its tail's width, in dots' radii, and its opacity; its head's radius, in dots' radii; and its
// pale core's radius and opacity
const tailWidth = 1.4
const tailOpacity = 0.45
const headRadius = 1.2
const coreRadius = 0.55
const coreOpacity = 0.85
// How long a flash of the source or a detector takes to fade to about a third of its brightness, in seconds
const flashTime = 0.25

// The laser at the source, from its back to its aperture along the bench and its half width across it, in bench units
const laserBack = -sourceDistance - 0.65
const laserHalfWidth = 0.22
// The laser's aperture, a dot in the light's colour: its opacity between photons and how much it gains as one leaves,
// and its radius in pixels between photons and how much it grows as one leaves
const apertureOpacity = 0.55
const apertureFlash = 0.45
const apertureRadius = 2
const apertureGrowth = 1.5
// How thick the barrier and the screen are drawn, as a share of a bench unit, within the thinnest and thickest in
// pixels
const wallThickness = 0.08
const thinnestWall = 2
const thickestWall = 4
// A detector's mark beside each slit: its size, as a share of a bench unit within the smallest and largest in pixels,
// and the gap between it and its slit, in bench units
const markSize = 0.3
const smallestMark = 7
const largestMark = 13
const markGap = 0.06
// The radius of a mark's rounded corners, as a share of its size
const markCorner = 0.25
// A mark's flash as a photon is found at its slit, in shares of the mark's size: a glow round it, whose radius is the
// first below and grows by the second as the flash peaks, when its opacity is the third; and a dot in the mark's
// middle, with the last as its radius
const glowRadius = 0.5
const glowGrowth = 0.6
const glowOpacity = 0.5
const flashDotRadius = 1 / 3
// The faintest fringe a guide is drawn to, as its brightness against the brightest's
const faintestFringe = 0.2
// The guides' dashes and gaps, in pixels, and a line with none
const dashes = [4, 4]
const solid: number[] = []
// How faintly the guides are drawn, as the opacity of their lines
const guideOpacity = 0.4
// The histogram: its axis's opacity and its bars'; its curve's opacity before the first photon lands and after; and
// the curve's width, in pixels
const axisOpacity = 0.6
const barOpacity = 0.6
const faintCurveOpacity = 0.45
const curveOpacity = 0.9
const curveWidth = 1.25

// The words on the diagram
const labels = {
  source: 'Source',
  slits: 'Slits',
  detectorOff: 'Detector: off',
  detectorOn: 'Detector: on',
  screen: 'Screen',
  interference: 'Interference pattern',
  bands: 'Two bands',
} as const
// The name of one of the words
type Label = keyof typeof labels
// Every label, to measure them all
const labelNames: readonly Label[] = ['source', 'slits', 'detectorOff', 'detectorOn', 'screen', 'interference', 'bands']
// The least room left between two labels side by side in a row, in pixels
const labelGap = 8

// What the diagram keeps from frame to frame: the arrays it copies the photons and the expected curve into, and what
// it has worked out for the bench and the detector as they last were, which changes only when they do
export interface Drawing {
  packets: Packets
  expected: Expected
  // The bright fringes a guide is drawn to, and how many there are
  fringes: Float64Array
  fringeCount: number
  // How each slit's wave starts on the bench
  start: SlitStart
  // The runs of arcs kept for the family being drawn, four numbers to each: its radius in pixels, the angles on the
  // bench it runs from and to, and its step of opacity; and how many are kept
  runs: Float64Array
  runCount: number
  // The light's colour, as the context takes it
  lightColour: string
  // The bench and the detector the above were worked out for, none at first
  apparatus: Apparatus | null
  detector: boolean | null
  // The labels' letters, and how wide each label is in them, measured when the letters' size changes
  fontSize: number
  font: string
  labelWidths: Record<Label, number>
}

// What the diagram keeps, before its first frame
export function createDrawing(): Drawing {
  return {
    packets: createPackets(),
    expected: createExpected(),
    fringes: new Float64Array(mostFringes),
    fringeCount: 0,
    start: { strength: 0, spreadScale: 0 },
    runs: new Float64Array(4 * firstRuns),
    runCount: 0,
    lightColour: '#ffffff',
    apparatus: null,
    detector: null,
    fontSize: 0,
    font: '',
    labelWidths: { source: 0, slits: 0, detectorOff: 0, detectorOn: 0, screen: 0, interference: 0, bands: 0 },
  }
}

// A number, held to no less than one bound and no more than another
function clamp(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most)
}

// Works out again what depends on the bench and the detector, when either has changed since the last frame
function prepare(drawing: Drawing, apparatus: Apparatus, detector: boolean): void {
  if (apparatus === drawing.apparatus && detector === drawing.detector) return
  const pattern = interferencePattern(apparatus)
  if (apparatus !== drawing.apparatus) {
    // The light's hue at its full brightness. The scene dims the ends of the spectrum as the eye sees them, and its
    // bloom makes up for it; thin lines on a dark panel have nothing to, so the diagram keeps them bright
    const [red, green, blue] = wavelengthColour(apparatus.wavelength)
    const brightest = Math.max(red, green, blue, 1e-6)
    const channel = (value: number) => Math.round((value / brightest) * 255)
    drawing.lightColour = `rgb(${channel(red)} ${channel(green)} ${channel(blue)})`
    drawing.start = slitStart(apparatus)
    // Only the fringes bright enough to see are given a guide
    const count = brightFringes(apparatus, drawing.fringes)
    let kept = 0
    for (let i = 0; i < count; i++) {
      if (pattern.density(drawing.fringes[i]) < faintestFringe) continue
      drawing.fringes[kept] = drawing.fringes[i]
      kept++
    }
    drawing.fringeCount = kept
  }
  fillExpected(drawing.expected, detector ? (across) => bandDensity(apparatus, across) : pattern.density)
  drawing.apparatus = apparatus
  drawing.detector = detector
}

// Sets the labels' letters for the layout's size, and measures the labels in them, when that size has changed
function prepareLabels(context: CanvasRenderingContext2D, drawing: Drawing, fontSize: number): void {
  if (fontSize === drawing.fontSize) return
  drawing.fontSize = fontSize
  drawing.font = `500 ${fontSize}px system-ui, sans-serif`
  context.font = drawing.font
  for (const label of labelNames) drawing.labelWidths[label] = context.measureText(labels[label]).width
}

// Keeps a run of an arc, to be stroked with its family's other runs at its opacity: its radius in pixels, the angles
// on the bench it runs from and to, and its step of opacity. The room is kept from frame to frame, and doubled by a
// frame that needs more of it than any before
function keepRun(drawing: Drawing, radius: number, from: number, to: number, step: number): void {
  if (4 * (drawing.runCount + 1) > drawing.runs.length) {
    const grown = new Float64Array(2 * drawing.runs.length)
    grown.set(drawing.runs)
    drawing.runs = grown
  }
  const at = 4 * drawing.runCount
  drawing.runs[at] = radius
  drawing.runs[at + 1] = from
  drawing.runs[at + 2] = to
  drawing.runs[at + 3] = step
  drawing.runCount++
}

// Strokes the runs kept for one family, round a centre on the page, as one path for each step of opacity, and lets
// them go
function strokeRuns(context: CanvasRenderingContext2D, drawing: Drawing, x: number, y: number): void {
  const { runs, runCount } = drawing
  for (let step = 1; step <= opacitySteps; step++) {
    let begun = false
    for (let i = 0; i < runCount; i++) {
      const at = 4 * i
      if (runs[at + 3] !== step) continue
      if (!begun) {
        context.globalAlpha = step / opacitySteps
        context.beginPath()
        begun = true
      }
      const radius = runs[at]
      const start = pageAngle(runs[at + 1])
      const end = pageAngle(runs[at + 2])
      const from = Math.min(start, end)
      // Each run starts a piece of the path of its own, which the path would otherwise join to the last by a line
      context.moveTo(x + radius * Math.cos(from), y + radius * Math.sin(from))
      context.arc(x, y, radius, from, Math.max(start, end))
    }
    if (begun) context.stroke()
  }
  drawing.runCount = 0
}

// The arcs along one family of crests: round the source in front of the barrier, or round one slit behind it. A
// crest lies wherever a path from the source is a whole number of wavelengths past the turn every packet shares, so
// each arc is a path's crest, and the photons' light along it sets how strongly each piece of it is drawn. The arcs
// are clipped to their side of the barrier by the caller
function drawCrests(
  context: CanvasRenderingContext2D,
  layout: DiagramLayout,
  drawing: Drawing,
  apparatus: Apparatus,
  turn: number,
  side: -1 | 0 | 1,
): void {
  const { packets, start } = drawing
  const behind = side !== 0
  const wavelength = drawnWavelength(apparatus)
  // The family's centre, the path the light has come to reach it, and how far either side of the axis it is drawn
  const centreAlong = behind ? 0 : -sourceDistance
  const centreAcross = (side * apparatus.slitSeparation) / 2
  const pathBefore = behind ? pathToSlits(apparatus) : 0
  const reach = behind ? Math.PI / 2 : beamReach
  // How far along and across the arcs may reach before the clip takes them: the barrier or the screen, and the plate's
  // or the screen's side
  const farthestAlong = behind ? screenDistance : 0
  const farthestAcross = behind ? screenHalfWidth : plateHalfWidth
  const x = pageX(layout, centreAlong)
  const y = pageY(layout, centreAcross)
  const first = firstCrest(Math.max(pathBefore, packets.nearest - packetReach), wavelength, turn)
  const crests = Math.floor((packets.farthest + packetReach - first) / wavelength) + 1
  for (let crest = 0; crest < crests; crest++) {
    const path = first + crest * wavelength
    const radius = path - pathBefore
    if (radius <= 0) continue
    const pixels = radius * layout.scale
    const pieces = Math.ceil((2 * reach) / Math.min(widestPiece, piecePixels / pixels))
    const piece = (2 * reach) / pieces
    // Each run of pieces drawn at the same opacity is drawn as one arc, from the piece it began at
    let runFrom = 0
    let runStep = 0
    for (let i = 0; i <= pieces; i++) {
      let opacityStep = 0
      if (i < pieces) {
        const angle = -reach + (i + 0.5) * piece
        const along = centreAlong + radius * Math.cos(angle)
        const across = centreAcross + radius * Math.sin(angle)
        // A piece wholly past the barrier, the screen or the bench's side is left out; one across the edge is clipped
        const margin = radius * piece
        if (along <= farthestAlong + margin && Math.abs(across) <= farthestAcross + margin) {
          const strength = behind ? slitStrength(start, radius, angle) : sourceStrength(radius, angle)
          const light = strength * strength * packetsLight(packets, path, along, across, behind)
          opacityStep = Math.round(arcOpacity(light) * opacitySteps)
        }
      }
      if (opacityStep === runStep) continue
      if (runStep > 0) {
        keepRun(drawing, pixels, -reach + runFrom * piece, -reach + i * piece, runStep)
      }
      runFrom = i
      runStep = opacityStep
    }
  }
  strokeRuns(context, drawing, x, y)
}

// Clips what is drawn next to a rectangle of the bench, from one point along it to another and from one point across
// it to another. The caller saves the context before, and restores it after, to lift the clip
function clipTo(
  context: CanvasRenderingContext2D,
  layout: DiagramLayout,
  alongFrom: number,
  alongTo: number,
  across: number,
): void {
  const left = pageX(layout, alongFrom)
  const top = Math.min(pageY(layout, -across), pageY(layout, across))
  context.beginPath()
  context.rect(left, top, pageX(layout, alongTo) - left, 2 * across * layout.scale)
  context.clip()
}

// The wave: the source's arcs in front of the barrier, and each slit's behind it
function drawWave(
  context: CanvasRenderingContext2D,
  layout: DiagramLayout,
  drawing: Drawing,
  apparatus: Apparatus,
): void {
  const { packets } = drawing
  fillPackets(packets, simulation.photons, simulation.time)
  if (packets.count === 0) return
  const turn = carrierTurn(apparatus, simulation.time)
  context.strokeStyle = drawing.lightColour
  context.lineWidth = clamp(drawnWavelength(apparatus) * layout.scale * arcThickness, thinnestArc, thickestArc)
  context.save()
  clipTo(context, layout, -sourceDistance, 0, plateHalfWidth)
  drawCrests(context, layout, drawing, apparatus, turn, 0)
  context.restore()
  context.save()
  clipTo(context, layout, 0, screenDistance, screenHalfWidth)
  drawCrests(context, layout, drawing, apparatus, turn, -1)
  drawCrests(context, layout, drawing, apparatus, turn, 1)
  context.restore()
  context.globalAlpha = 1
}

// The faint dashed lines that explain the pattern. Unobserved, from between the slits to each bright fringe, where
// the two slits' paths differ by a whole number of wavelengths. Measured, from the source through each edge of each
// slit to the screen, the straight lines that bound the slits' image
function drawGuides(
  context: CanvasRenderingContext2D,
  layout: DiagramLayout,
  drawing: Drawing,
  apparatus: Apparatus,
  detector: boolean,
): void {
  context.strokeStyle = guideColour
  context.globalAlpha = guideOpacity
  context.lineWidth = 1
  context.setLineDash(dashes)
  context.beginPath()
  const screen = pageX(layout, screenDistance)
  if (detector) {
    const source = pageX(layout, -sourceDistance)
    for (let side = -1; side <= 1; side += 2) {
      for (let edge = -1; edge <= 1; edge += 2) {
        const across = (side * apparatus.slitSeparation) / 2 + (edge * slitWidth) / 2
        context.moveTo(source, pageY(layout, 0))
        context.lineTo(screen, pageY(layout, across * magnification))
      }
    }
  } else {
    for (let i = 0; i < drawing.fringeCount; i++) {
      context.moveTo(pageX(layout, 0), pageY(layout, 0))
      context.lineTo(screen, pageY(layout, drawing.fringes[i]))
    }
  }
  context.stroke()
  context.setLineDash(solid)
  context.globalAlpha = 1
}

// The apparatus: the laser at the source, its aperture glowing in the light's colour and flashing as each photon
// leaves; the barrier with its two slits; and the screen
function drawHardware(
  context: CanvasRenderingContext2D,
  layout: DiagramLayout,
  drawing: Drawing,
  apparatus: Apparatus,
): void {
  const { scale } = layout
  context.lineWidth = 1
  context.strokeStyle = hardwareColour
  context.fillStyle = hardwareFill
  const laserLeft = pageX(layout, laserBack)
  const laserTop = pageY(layout, -laserHalfWidth)
  context.beginPath()
  context.rect(laserLeft, laserTop, pageX(layout, -sourceDistance) - laserLeft, 2 * laserHalfWidth * scale)
  context.fill()
  context.stroke()
  const { photons, time } = simulation
  const newest = photons.length > 0 ? photons[photons.length - 1].emittedAt : -Infinity
  const flash = Math.exp(-Math.max(time - newest, 0) / flashTime)
  context.fillStyle = drawing.lightColour
  context.globalAlpha = apertureOpacity + apertureFlash * flash
  context.beginPath()
  context.arc(pageX(layout, -sourceDistance), pageY(layout, 0), apertureRadius + apertureGrowth * flash, 0, 2 * Math.PI)
  context.fill()
  context.globalAlpha = 1
  // The barrier, with gaps where the slits are, and the screen, as thick lines
  context.lineWidth = clamp(wallThickness * scale, thinnestWall, thickestWall)
  context.lineCap = 'butt'
  const half = apparatus.slitSeparation / 2
  const gap = slitWidth / 2
  const barrier = pageX(layout, 0)
  context.beginPath()
  context.moveTo(barrier, pageY(layout, -plateHalfWidth))
  context.lineTo(barrier, pageY(layout, -half - gap))
  context.moveTo(barrier, pageY(layout, -half + gap))
  context.lineTo(barrier, pageY(layout, half - gap))
  context.moveTo(barrier, pageY(layout, half + gap))
  context.lineTo(barrier, pageY(layout, plateHalfWidth))
  const screen = pageX(layout, screenDistance)
  context.moveTo(screen, pageY(layout, -screenHalfWidth))
  context.lineTo(screen, pageY(layout, screenHalfWidth))
  context.stroke()
}

// The detector's mark beside each slit, on the barrier on the slit's outer side: dim while the detector is off; amber
// while it is on, and flashing in the light's colour when a photon is found at its slit
function drawDetectors(
  context: CanvasRenderingContext2D,
  layout: DiagramLayout,
  drawing: Drawing,
  apparatus: Apparatus,
  detector: boolean,
): void {
  const size = clamp(markSize * layout.scale, smallestMark, largestMark)
  const x = pageX(layout, 0)
  const { foundAt, time } = simulation
  for (let side = -1; side <= 1; side += 2) {
    const across = side * (apparatus.slitSeparation / 2 + slitWidth / 2 + markGap) + (side * size) / 2 / layout.scale
    const y = pageY(layout, across)
    const found = side < 0 ? foundAt.left : foundAt.right
    const flash = detector ? Math.exp(-Math.max(time - found, 0) / flashTime) : 0
    if (flash > 0.01) {
      context.fillStyle = drawing.lightColour
      context.globalAlpha = glowOpacity * flash
      context.beginPath()
      context.arc(x, y, size * (glowRadius + glowGrowth * flash), 0, 2 * Math.PI)
      context.fill()
    }
    context.globalAlpha = 1
    context.fillStyle = detector ? measuredColour : hardwareFill
    context.strokeStyle = detector ? measuredColour : hardwareColour
    context.lineWidth = 1
    context.beginPath()
    context.roundRect(x - size / 2, y - size / 2, size, size, size * markCorner)
    context.fill()
    context.stroke()
    if (flash > 0.01) {
      context.fillStyle = drawing.lightColour
      context.globalAlpha = flash
      context.beginPath()
      context.arc(x, y, size * flashDotRadius, 0, 2 * Math.PI)
      context.fill()
      context.globalAlpha = 1
    }
  }
}

// The dot a wave collapses into, at a point on the page, this long after its collapse began: growing as the wave
// shrinks into it, then ringed as the collapse ends, and fading after at its own pace. Nothing before it begins
function drawCollapse(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  age: number,
  radius: number,
  fade: number,
): void {
  if (age < 0) return
  const after = age - collapseTime
  if (after < 0) {
    context.globalAlpha = 1
    context.beginPath()
    context.arc(x, y, radius * (age / collapseTime), 0, 2 * Math.PI)
    context.fill()
    return
  }
  if (after < ringTime) {
    const share = after / ringTime
    context.globalAlpha = (1 - share) * (1 - share)
    context.beginPath()
    context.arc(x, y, radius * (1 + ringSpread * share), 0, 2 * Math.PI)
    context.stroke()
  }
  context.globalAlpha = Math.exp(-after / fade)
  context.beginPath()
  context.arc(x, y, radius, 0, 2 * Math.PI)
  context.fill()
}

// The photons found: a dot on the screen where each of the newest landed, and for each measured photon a bead at the
// point in its slit where it was found and, flying from there to the screen, a particle with a short tail
function drawPhotons(context: CanvasRenderingContext2D, layout: DiagramLayout, drawing: Drawing): void {
  const radius = clamp(dotSize * layout.scale, smallestDot, largestDot)
  const { hits, photons, time, written } = simulation
  context.fillStyle = drawing.lightColour
  context.strokeStyle = drawing.lightColour
  context.lineWidth = 1
  const screen = pageX(layout, screenDistance)
  const oldest = Math.max(written - Math.min(hitCapacity, newestHits), 0)
  for (let i = written - 1; i >= oldest; i--) {
    const slot = i % hitCapacity
    const age = time - hits.at[slot]
    // A burst fired while time is paused is dated before the hits that landed just before it, so the newest hits are
    // not always in order of age, and each one is looked at
    if (age > screenShown) continue
    drawCollapse(context, screen, pageY(layout, hits.across[slot]), age, radius, screenFade)
  }
  const barrier = pageX(layout, 0)
  for (let i = 0; i < photons.length; i++) {
    const photon = photons[i]
    if (photon.fate !== 'measured') continue
    const age = time - photon.collapseAt
    if (age < 0) continue
    context.fillStyle = drawing.lightColour
    drawCollapse(context, barrier, pageY(layout, photon.collapseAcross), age, radius, slitFade)
    if (!particleFlying(photon, time)) continue
    const headX = pageX(layout, particleAlong(photon, time))
    const headY = pageY(layout, particleAcross(photon, time))
    const tailX = pageX(layout, particleAlong(photon, time - trailTime))
    const tailY = pageY(layout, particleAcross(photon, time - trailTime))
    context.globalAlpha = tailOpacity
    context.lineWidth = radius * tailWidth
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(tailX, tailY)
    context.lineTo(headX, headY)
    context.stroke()
    context.globalAlpha = 1
    context.beginPath()
    context.arc(headX, headY, radius * headRadius, 0, 2 * Math.PI)
    context.fill()
    context.fillStyle = coreColour
    context.globalAlpha = coreOpacity
    context.beginPath()
    context.arc(headX, headY, radius * coreRadius, 0, 2 * Math.PI)
    context.fill()
    context.lineWidth = 1
    context.lineCap = 'butt'
  }
  context.globalAlpha = 1
}

// The histogram of where photons have landed, its bars growing rightwards from beside the screen, with the curve of
// where they are expected to land drawn over it
function drawHistogram(context: CanvasRenderingContext2D, layout: DiagramLayout, drawing: Drawing): void {
  const { bins, landed } = simulation
  const { expected } = drawing
  const left = layout.histogramLeft
  const width = layout.histogramWidth
  const full = fullCount(expected, bins, landed)
  // The axis the bars stand on
  context.strokeStyle = hardwareColour
  context.globalAlpha = axisOpacity
  context.lineWidth = 1
  context.beginPath()
  context.moveTo(left, pageY(layout, -screenHalfWidth))
  context.lineTo(left, pageY(layout, screenHalfWidth))
  context.stroke()
  if (full > 0) {
    const binWidth = (2 * screenHalfWidth) / bins.length
    context.fillStyle = drawing.lightColour
    context.globalAlpha = barOpacity
    context.beginPath()
    for (let i = 0; i < bins.length; i++) {
      if (bins[i] === 0) continue
      const from = pageY(layout, -screenHalfWidth + i * binWidth)
      const to = pageY(layout, -screenHalfWidth + (i + 1) * binWidth)
      context.rect(left, Math.min(from, to), (bins[i] / full) * width, Math.abs(to - from))
    }
    context.fill()
  }
  // The curve, faint until the first photon lands
  context.strokeStyle = curveColour
  context.globalAlpha = landed > 0 ? curveOpacity : faintCurveOpacity
  context.lineWidth = curveWidth
  context.lineJoin = 'round'
  context.beginPath()
  for (let i = 0; i < sampleCount; i++) {
    const x = left + curveShare(expected, i, landed, full) * width
    const y = pageY(layout, sampleAcross(i))
    if (i === 0) context.moveTo(x, y)
    else context.lineTo(x, y)
  }
  context.stroke()
  context.globalAlpha = 1
}

// A label in one of the rows, centred on a point across the box but kept inside it
function drawLabel(
  context: CanvasRenderingContext2D,
  layout: DiagramLayout,
  drawing: Drawing,
  label: Label,
  x: number,
  y: number,
): void {
  const half = drawing.labelWidths[label] / 2
  const centre = clamp(x, half + 2, layout.width - half - 2)
  context.fillText(labels[label], centre, y)
}

// The labels: the source, the detector and the screen in the row below the bench, the slits and the pattern in the
// row above it, the pattern's name over the histogram's right-hand end. In a box too small for every label to stand
// in its place, the slits' and the detector's keep theirs and the others give way, out towards the box's edges but
// never past them: the source's to the left, and the screen's and the pattern's name to the right
function drawLabels(
  context: CanvasRenderingContext2D,
  layout: DiagramLayout,
  drawing: Drawing,
  detector: boolean,
): void {
  context.font = drawing.font
  context.textAlign = 'center'
  context.textBaseline = 'alphabetic'
  context.fillStyle = labelColour
  const widths = drawing.labelWidths
  const slits = pageX(layout, 0)
  const detectorLabel: Label = detector ? 'detectorOn' : 'detectorOff'
  const detectorReach = widths[detectorLabel] / 2 + labelGap
  const source = Math.min(pageX(layout, (laserBack - sourceDistance) / 2), slits - detectorReach - widths.source / 2)
  drawLabel(context, layout, drawing, 'source', source, layout.bottomRow)
  const screen = Math.max(pageX(layout, screenDistance), slits + detectorReach + widths.screen / 2)
  drawLabel(context, layout, drawing, 'screen', screen, layout.bottomRow)
  drawLabel(context, layout, drawing, 'slits', slits, layout.topRow)
  const pattern: Label = detector ? 'bands' : 'interference'
  const right = layout.histogramLeft + layout.histogramWidth
  const patternAt = Math.max(right - widths[pattern] / 2, slits + widths.slits / 2 + labelGap + widths[pattern] / 2)
  drawLabel(context, layout, drawing, pattern, patternAt, layout.topRow)
  context.fillStyle = detector ? measuredColour : labelColour
  drawLabel(context, layout, drawing, detectorLabel, slits, layout.bottomRow)
}

// Draws the diagram for this frame, in a box laid out at this size, on a canvas with this many of its pixels to each
// of the box's
export function drawDiagram(
  context: CanvasRenderingContext2D,
  drawing: Drawing,
  layout: DiagramLayout,
  pixelRatio: number,
): void {
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, context.canvas.width, context.canvas.height)
  if (layout.scale <= 0) return
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  const { apparatus, detector } = useExperiment.getState()
  prepare(drawing, apparatus, detector)
  prepareLabels(context, drawing, layout.fontSize)
  drawGuides(context, layout, drawing, apparatus, detector)
  drawWave(context, layout, drawing, apparatus)
  drawHardware(context, layout, drawing, apparatus)
  drawDetectors(context, layout, drawing, apparatus, detector)
  drawPhotons(context, layout, drawing)
  drawHistogram(context, layout, drawing)
  drawLabels(context, layout, drawing, detector)
}
