import assert from 'node:assert/strict'
import { test } from 'node:test'
import { screenDistance, screenHalfWidth } from '../experiment/bench.ts'
import { benchFrom, fitDiagram, pageAngle, pageX, pageY, type DiagramLayout } from './layout.ts'

// The boxes the page puts the diagram in: beside the scene in a wide window, filling a wide window, a strip under the
// scene on a phone held upright, and a few others besides
const boxes: readonly (readonly [number, number])[] = [
  [600, 375],
  [1248, 690],
  [390, 240],
  [320, 200],
  [800, 800],
  [1600, 400],
]

// The leftmost, rightmost, topmost and bottommost points of the drawing: the bench from behind the laser to the
// histogram's longest bar, and the labels' rows, allowing a label's letters a quarter of their size below its baseline
// and as much as their whole size above it
function extent(layout: DiagramLayout): [number, number, number, number] {
  return [
    pageX(layout, benchFrom),
    layout.histogramLeft + layout.histogramWidth,
    layout.topRow - layout.fontSize,
    layout.bottomRow + layout.fontSize / 4,
  ]
}

void test('the bench, the histogram and the labels all lie inside the box', () => {
  for (const [width, height] of boxes) {
    const layout = fitDiagram(width, height)
    const [left, right, top, bottom] = extent(layout)
    const at = `${width} by ${height}`
    assert.ok(left >= 0 && right <= width, `${at}: ${left} to ${right} across`)
    assert.ok(top >= 0 && bottom <= height, `${at}: ${top} to ${bottom} down`)
    // The screen's ends are between the rows of labels
    assert.ok(pageY(layout, -screenHalfWidth) > layout.topRow, at)
    assert.ok(pageY(layout, screenHalfWidth) < layout.bottomRow - layout.fontSize / 2, at)
  }
})

void test('the bench is drawn as large as the box lets it be, at one scale both ways', () => {
  for (const [width, height] of boxes) {
    const layout = fitDiagram(width, height)
    const [left, right, top, bottom] = extent(layout)
    // It is held by the box's height or by its width, so it fills one of them but for the margins
    const fillsHeight = bottom - top > 0.85 * height
    const fillsWidth = right - left > 0.85 * width
    assert.ok(fillsHeight || fillsWidth, `${width} by ${height}`)
    // A unit along the bench is as long as a unit across it, so a circle is drawn round
    const along = pageX(layout, 1) - pageX(layout, 0)
    const across = Math.abs(pageY(layout, 1) - pageY(layout, 0))
    assert.ok(Math.abs(along - across) < 1e-9)
    assert.ok(Math.abs(along - layout.scale) < 1e-9)
  }
})

void test('the drawing is centred in the box', () => {
  for (const [width, height] of boxes) {
    const layout = fitDiagram(width, height)
    const [left, right] = extent(layout)
    assert.ok(Math.abs(left - (width - right)) < 1e-9, `${width} by ${height}`)
    assert.equal(layout.originY, height / 2)
  }
})

void test('the histogram stands beside the screen, and a wide box gives it more room', () => {
  for (const [width, height] of boxes) {
    const layout = fitDiagram(width, height)
    assert.ok(layout.histogramLeft > pageX(layout, screenDistance), `${width} by ${height}`)
    assert.ok(layout.histogramWidth >= 1.8 * layout.scale - 1e-9)
    assert.ok(layout.histogramWidth <= 4 * layout.scale + 1e-9)
  }
  const narrow = fitDiagram(800, 800)
  const wide = fitDiagram(1600, 400)
  assert.ok(wide.histogramWidth / wide.scale > narrow.histogramWidth / narrow.scale)
})

void test('labels stay legible in the smallest box and grow no larger than they need in a large one', () => {
  assert.equal(fitDiagram(390, 240).fontSize, 11)
  assert.equal(fitDiagram(200, 120).fontSize, 11)
  assert.equal(fitDiagram(1248, 690).fontSize, 15)
  for (const [width, height] of boxes) {
    const { fontSize } = fitDiagram(width, height)
    assert.ok(fontSize >= 11 && fontSize <= 15)
  }
})

void test('a box too small to hold anything draws nothing, with no number out of bounds', () => {
  for (const [width, height] of [
    [0, 0],
    [10, 10],
    [400, 20],
  ]) {
    const layout = fitDiagram(width, height)
    assert.equal(layout.scale, 0)
    assert.equal(layout.histogramWidth, 0)
    for (const value of Object.values(layout)) assert.ok(Number.isFinite(value), `${width} by ${height}`)
  }
})

void test("the slit on the left of a photon's way is drawn at the top, as seen from above", () => {
  const layout = fitDiagram(600, 375)
  assert.ok(pageY(layout, -1) < pageY(layout, 1))
  // An arc turning toward positive across turns down the page, which is the way a canvas measures its angles
  assert.ok(pageAngle(0.5) > 0)
})
