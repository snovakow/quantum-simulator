import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  beamHalfHeight,
  beamSpread,
  benchUnitsPerNanometre,
  defaultApparatus,
  distance,
  drawnWavelength,
  magnification,
  packetLength,
  pathToSlits,
  screenDistance,
  screenHalfHeight,
  screenHalfWidth,
  slitFalloff,
  slitWidth,
  sourceDistance,
  sourceFalloff,
  waveSpeed,
} from './bench.ts'

void test('the bench keeps its measurements, which the scene and the diagram are drawn to', () => {
  // The source 4 units in front of the barrier and the screen 6 behind it, 9 wide and 2 tall
  assert.equal(sourceDistance, 4)
  assert.equal(screenDistance, 6)
  assert.equal(screenHalfWidth, 4.5)
  assert.equal(screenHalfHeight, 1)
  // Two slits a quarter of a unit wide, 1.2 apart as the app opens, in green light
  assert.equal(slitWidth, 0.25)
  assert.deepEqual(defaultApparatus, { slitSeparation: 1.2, wavelength: 550 })
  // A packet 0.6 long that travels 3.5 units a second
  assert.equal(packetLength, 0.6)
  assert.equal(waveSpeed, 3.5)
  // A beam 0.45 radians wide and 0.38 tall, whose wave weakens over 1 unit from the source and over half a unit
  // from a slit
  assert.equal(beamSpread, 0.45)
  assert.equal(beamHalfHeight, 0.38)
  assert.equal(sourceFalloff, 1)
  assert.equal(slitFalloff, 0.5)
})

void test('light of 550 nanometres is drawn a quarter of a bench unit long, and other light in proportion', () => {
  assert.equal(defaultApparatus.wavelength, 550)
  assert.equal(drawnWavelength(defaultApparatus), 0.25)
  assert.equal(drawnWavelength({ slitSeparation: 1.2, wavelength: 1100 }), 0.5)
  const violet = drawnWavelength({ slitSeparation: 1.2, wavelength: 400 })
  const red = drawnWavelength({ slitSeparation: 1.2, wavelength: 700 })
  assert.ok(Math.abs(violet - 400 * benchUnitsPerNanometre) < 1e-15)
  assert.ok(Math.abs(red / violet - 700 / 400) < 1e-12)
})

void test('a distance on the bench is the straight line between two points', () => {
  assert.equal(distance(3, 4), 5)
  assert.equal(distance(0, -2.5), 2.5)
  assert.equal(distance(6, 0), 6)
  // The same whichever way either difference runs, and the same as Math.hypot to the last few digits
  for (const [along, across] of [
    [4, 0.6],
    [6, 3.9],
    [0.3, 8.1],
  ]) {
    const apart = distance(along, across)
    assert.equal(distance(-along, across), apart)
    assert.equal(distance(along, -across), apart)
    assert.ok(Math.abs(apart - Math.hypot(along, across)) < 1e-14, `${along}, ${across}`)
  }
})

void test('both slits are as far from the source, and farther the wider apart they are', () => {
  // The source, the middle of the barrier and a slit 3 units from it make a 3-4-5 triangle
  assert.equal(pathToSlits({ slitSeparation: 6, wavelength: 550 }), 5)
  assert.equal(pathToSlits({ slitSeparation: 0, wavelength: 550 }), sourceDistance)
  assert.ok(
    pathToSlits({ slitSeparation: 2, wavelength: 550 }) > pathToSlits({ slitSeparation: 0.8, wavelength: 550 }),
  )
})

void test('a straight line from the source through the barrier meets the screen magnified', () => {
  // A line through a point 1 unit across the barrier climbs 1 across for every 4 along, and the screen is 10 along
  // from the source
  const climb = 1 / sourceDistance
  assert.equal(climb * (sourceDistance + screenDistance), magnification)
  assert.equal(magnification, 2.5)
})
