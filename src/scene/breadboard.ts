import { abs, color, fract, fwidth, max, mix, normalLocal, positionWorld, smoothstep, step } from 'three/tsl'
import { MeshStandardNodeMaterial } from 'three/webgpu'
import { benchFarEdge, benchHalfWidth, benchNearEdge } from './layout.ts'

// The optical table's top: a dark breadboard with a regular grid of small tapped holes, drawn as a pattern on its
// face rather than built, so the whole table is one box

// The table's finish, and the dark of its holes
const tableColour = '#1d1e22'
const holeColour = '#050506'
// A satin finish, so the key light spreads into a soft pool on it rather than a glint
const tableRoughness = 0.6
const tableMetalness = 0.3
// How far apart the holes are, in bench units, and each hole's radius as a share of that spacing
const holePitch = 0.25
const holeShare = 0.2
// How wide a border without holes runs round the table's edge, in bench units
const holeMargin = 0.2
// How many holes a pixel spans where the holes begin to blur into the table's even tone, and where they are gone
// into it. Far away or at a grazing angle a hole is smaller than a few pixels, and drawn one by one there the holes
// would shimmer and make moiré, so the table shows the grid's average tone instead
const blurFrom = 0.15
const blurTo = 0.35
// The share of the table's face the holes take up, which is what the grid averages to from afar
const holeCover = Math.PI * holeShare * holeShare
// Where the table's middle is along the bench, and half its length
const tableMiddle = (benchNearEdge + benchFarEdge) / 2
const tableHalfLength = (benchFarEdge - benchNearEdge) / 2

// Makes the table's material: its top face carries the hole grid, its sides are plain
export function createBreadboard(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: tableRoughness, metalness: tableMetalness })
  // Where a point of the table's top lies on the grid, counted in holes, with a row of holes under the optical axis,
  // and how far it is from the nearest hole's centre
  const grid = positionWorld.xz.div(holePitch)
  const fromHole = fract(grid.add(0.5)).sub(0.5).length()
  // How many holes one pixel spans here, which sets how soft a hole's edge is drawn and when the grid blurs away
  const spread = fwidth(grid)
  const perPixel = max(max(spread.x, spread.y), 1e-4)
  const inHole = smoothstep(perPixel.negate().add(holeShare), perPixel.add(holeShare), fromHole).oneMinus()
  const dark = mix(inHole, holeCover, smoothstep(blurFrom, blurTo, perPixel))
  // Holes only on the top face, and not in the border round its edge. The scene's z runs against the bench's along
  const withinWidth = step(abs(positionWorld.x), benchHalfWidth - holeMargin)
  const withinLength = step(abs(positionWorld.z.add(tableMiddle)), tableHalfLength - holeMargin)
  const onTop = step(0.5, normalLocal.y)
  material.colorNode = mix(color(tableColour), color(holeColour), dark.mul(withinWidth).mul(withinLength).mul(onTop))
  return material
}
