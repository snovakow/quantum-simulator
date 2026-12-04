import assert from 'node:assert/strict'
import { test } from 'node:test'
import { beamHalfHeight } from '../experiment/bench.ts'
import {
  blurFrom,
  blurTo,
  crestAverage,
  crestLight,
  edgeFade,
  edgeLight,
  glow,
  halfLight,
  heightProfile,
  rippleLight,
  sheetBrightness,
  sheetLight,
  standingBrightness,
  standingLight,
  troughLight,
} from './waveShape.ts'

// Lights from none to far more than any wave on the bench gives, each ten times the one before
const lights = [0, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 0.1, 1, 10, 100, 1e4, 1e8]

void test('a wave as large as the half light glows at half, and none glows at all without light', () => {
  assert.equal(glow(halfLight * halfLight), 0.5)
  assert.equal(glow(0), 0)
})

void test('the glow rises with the light and never passes 1', () => {
  for (let i = 1; i < lights.length; i++) {
    assert.ok(glow(lights[i]) > glow(lights[i - 1]), `${lights[i]}`)
    assert.ok(glow(lights[i]) < 1, `${lights[i]}`)
  }
})

void test("a crest's line is 1 on the crest and 0 in the trough, and never less", () => {
  assert.equal(crestLight(1), 1)
  assert.equal(crestLight(-1), 0)
  // A cosine rounded a hair past -1 still gives no light, not a number that isn't one
  assert.equal(crestLight(-1 - 1e-7), 0)
  // A quarter of a turn from the crest the line has all but gone
  assert.ok(crestLight(0) < 0.1, `${crestLight(0)}`)
})

void test("the crests' average is their light's mean over a turn", () => {
  const points = 100000
  let sum = 0
  for (let i = 0; i < points; i++) sum += crestLight(Math.cos(((i + 0.5) / points) * 2 * Math.PI))
  assert.ok(Math.abs(crestAverage - sum / points) < 1e-9, `${crestAverage} against ${sum / points}`)
  // The line's profile is the seventh power of the cosine of half the phase, whose mean over a turn is
  // (2 / pi) * (6 * 4 * 2) / (7 * 5 * 3)
  assert.ok(Math.abs(crestAverage - (2 / Math.PI) * (48 / 105)) < 1e-9, `${crestAverage}`)
})

void test('far-apart crests are lit lines over troughs, and crests crowded into a pixel are their average', () => {
  for (const span of [0, 0.1, blurFrom]) {
    assert.equal(rippleLight(1, span), 1)
    assert.equal(rippleLight(-1, span), troughLight)
  }
  for (const span of [blurTo, 1, 5]) {
    for (const cosine of [-1, -0.3, 0.4, 1]) {
      assert.ok(Math.abs(rippleLight(cosine, span) - (troughLight + (1 - troughLight) * crestAverage)) < 1e-12)
    }
  }
  // Between the two, a crest gives way to the average a little at a time
  let last = rippleLight(1, blurFrom)
  for (let i = 1; i <= 20; i++) {
    const here = rippleLight(1, blurFrom + ((blurTo - blurFrom) * i) / 20)
    assert.ok(here < last, `${i}`)
    last = here
  }
})

void test("a sheet's light fades away over the last stretch before its sides, the same on both", () => {
  const halfWidth = 4.5
  for (const across of [0, 1, -2.5, halfWidth - edgeFade, -(halfWidth - edgeFade)]) {
    assert.equal(edgeLight(across, halfWidth), 1, `${across}`)
  }
  for (const across of [halfWidth, -halfWidth, halfWidth + 1]) assert.equal(edgeLight(across, halfWidth), 0)
  const middle = halfWidth - edgeFade / 2
  assert.ok(Math.abs(edgeLight(middle, halfWidth) - 0.5) < 1e-12)
  assert.equal(edgeLight(middle - 0.1, halfWidth), edgeLight(-(middle - 0.1), halfWidth))
})

void test("the light stands in height as the beam's photons land, by the bell curve of its half height", () => {
  assert.equal(heightProfile(0), 1)
  for (const side of [-1, 1]) {
    assert.ok(Math.abs(heightProfile(side * beamHalfHeight) - Math.exp(-0.5)) < 1e-15)
    assert.ok(Math.abs(heightProfile(2 * side * beamHalfHeight) - Math.exp(-2)) < 1e-15)
  }
})

void test("the light standing upright fades away from the axis by the beam's profile, after its glow", () => {
  for (const light of lights) {
    for (const height of [0.3, -0.6]) {
      const expected = standingLight(light, 0) * heightProfile(height)
      assert.ok(Math.abs(standingLight(light, height) - expected) < 1e-15, `${light}, ${height}`)
    }
  }
})

void test("the wave's light never passes its own colour, on the sheets or where it stands upright", () => {
  assert.ok(sheetBrightness < 1 && standingBrightness < 1)
  for (const light of lights) {
    assert.ok(standingLight(light, 0) < standingBrightness, `${light}`)
    for (const cosine of [-1, 0, 0.5, 1]) {
      for (const span of [0, 0.4, 2]) {
        for (const across of [0, 3.9, -4.4]) {
          const shine = sheetLight(light, cosine, span, across, 4.5)
          assert.ok(shine >= 0 && shine < sheetBrightness, `${light}, ${cosine}, ${span}, ${across}`)
        }
      }
    }
  }
})
