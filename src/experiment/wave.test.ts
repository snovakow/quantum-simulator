import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  beamSpread,
  defaultApparatus,
  drawnWavelength,
  packetLength,
  pathToSlits,
  screenDistance,
  screenHalfWidth,
  slitFalloff,
  slitWidth,
  sourceDistance,
  sourceFalloff,
  waveSpeed,
  type Apparatus,
} from './bench.ts'
import {
  angularFrequency,
  carrierTurn,
  envelope,
  lightAt,
  packetLight,
  screenIntensity,
  sinc,
  slitWave,
  sourceWave,
  waveAt,
  waveNumber,
  type Side,
} from './wave.ts'

// The left slit and the right
const sides: Side[] = [-1, 1]

// The bench the app opens with, and the corners of what the panel offers
const benches: Apparatus[] = [
  defaultApparatus,
  { slitSeparation: 0.8, wavelength: 400 },
  { slitSeparation: 0.8, wavelength: 700 },
  { slitSeparation: 2, wavelength: 400 },
  { slitSeparation: 2, wavelength: 700 },
]

// A bench in words, for the message of a check that fails on it
const describe = ({ slitSeparation, wavelength }: Apparatus) => `slits ${slitSeparation} apart, ${wavelength} nm`

// How much farther from a point of the screen the left slit is than the right one
function pathDifference(apparatus: Apparatus, across: number): number {
  return slitWave(apparatus, -1, screenDistance, across).path - slitWave(apparatus, 1, screenDistance, across).path
}

// The first point right of the axis where the two paths differ by half a wavelength, found by halving the span it
// lies in: the difference grows steadily from nothing on the axis
function firstDarkFringe(apparatus: Apparatus): number {
  const half = drawnWavelength(apparatus) / 2
  let inside = 0
  let outside = screenHalfWidth
  for (let i = 0; i < 60; i++) {
    const middle = (inside + outside) / 2
    if (pathDifference(apparatus, middle) < half) inside = middle
    else outside = middle
  }
  return (inside + outside) / 2
}

void test('a packet is at its fullest where its path is its speed times its age', () => {
  for (const age of [0, 0.4, 1.7, 3]) {
    const middle = waveSpeed * age
    assert.equal(envelope(middle, age), 1)
    for (const offset of [0.01, 0.3, packetLength, 2]) {
      const ahead = envelope(middle + offset, age)
      const behind = envelope(middle - offset, age)
      assert.ok(ahead < 1, `${offset} ahead at ${age}`)
      assert.ok(Math.abs(ahead - behind) < 1e-12, `${offset} either side at ${age}`)
    }
    // One standard deviation from its middle, a Gaussian is down to exp(-1/2)
    assert.ok(Math.abs(envelope(middle + packetLength, age) - Math.exp(-0.5)) < 1e-12)
  }
})

void test('the wave turns once in each wavelength of path, and once in the time it takes to travel one', () => {
  for (const apparatus of benches) {
    const length = drawnWavelength(apparatus)
    assert.ok(Math.abs(waveNumber(apparatus) * length - 2 * Math.PI) < 1e-12, describe(apparatus))
    assert.ok(Math.abs(angularFrequency(apparatus) * (length / waveSpeed) - 2 * Math.PI) < 1e-12, describe(apparatus))
  }
  // On the axis in front of the barrier, a crest at the packet's middle is a trough half a wavelength on
  const age = 0.6
  const middle = waveSpeed * age - sourceDistance
  const crest = waveAt(defaultApparatus, middle, 0, age)
  const trough = waveAt(defaultApparatus, middle + drawnWavelength(defaultApparatus) / 2, 0, age)
  assert.ok(crest.real > 0 && Math.abs(crest.imaginary) < 1e-9 * crest.real)
  assert.ok(trough.real < 0 && Math.abs(trough.imaginary) < -1e-9 * trough.real)
  // Between them, a quarter of a wavelength on, the wave is a quarter of a turn on: its real part is nothing and its
  // imaginary part is above zero, since the phase grows with the path
  const between = waveAt(defaultApparatus, middle + drawnWavelength(defaultApparatus) / 4, 0, age)
  assert.ok(between.imaginary > 0 && Math.abs(between.real) < 1e-9 * between.imaginary)
})

void test('the source sends its beam forward, weaker off the axis and weaker with distance', () => {
  // At the source itself, on the axis, the wave has its whole strength. One falloff distance out it is down to
  // 1 / sqrt(2) of that, and at the barrier, 4 units out, to 1 / sqrt(1 + 4)
  assert.equal(sourceWave(-sourceDistance, 0).strength, 1)
  assert.ok(Math.abs(sourceWave(sourceFalloff - sourceDistance, 0).strength - Math.SQRT1_2) < 1e-12)
  assert.ok(Math.abs(sourceWave(0, 0).strength - 1 / Math.sqrt(5)) < 1e-12)
  // One beam spread off the axis, to either side, the beam's bell curve is down to exp(-1/2), however far out. The
  // angle is the one at the source, wherever along the bench the point is
  for (const reach of [0.5, 2, 3.5]) {
    for (const side of sides) {
      const wave = sourceWave(reach * Math.cos(beamSpread) - sourceDistance, side * reach * Math.sin(beamSpread))
      const where = `${reach} out to side ${side}`
      assert.ok(Math.abs(wave.path - reach) < 1e-12, where)
      assert.ok(Math.abs(wave.strength - Math.exp(-0.5) / Math.sqrt(1 + reach / sourceFalloff)) < 1e-12, where)
    }
  }
})

void test("a slit's spread is 1 straight ahead, the same either way, and turned over past where it cancels", () => {
  assert.equal(sinc(0), 1)
  assert.equal(sinc(1e-9), 1)
  for (const x of [0.3, 1, 2.5, 4]) assert.equal(sinc(-x), sinc(x))
  // Where the paths from the slit's two edges differ by half a turn, 2 / pi of what goes straight ahead is left, and
  // where they differ by a whole turn it cancels
  assert.ok(Math.abs(sinc(Math.PI / 2) - 2 / Math.PI) < 1e-15)
  assert.ok(Math.abs(sinc(Math.PI)) < 1e-15)
  assert.ok(sinc(Math.PI - 0.1) > 0 && sinc(Math.PI + 0.1) < 0)
})

void test('a slit spreads its light as a single slit does, weaker to the sides and weaker with distance', () => {
  for (const apparatus of benches) {
    for (const side of sides) {
      const slit = (side * apparatus.slitSeparation) / 2
      // Straight ahead of a slit none of its light cancels: one falloff distance out, the wave is down to 1 / sqrt(2)
      // of what the source's is at the slit
      const ahead = slitWave(apparatus, side, slitFalloff, slit)
      const where = `${describe(apparatus)}, slit ${side}`
      assert.ok(Math.abs(ahead.strength - sourceWave(0, slit).strength * Math.SQRT1_2) < 1e-12, where)
      assert.ok(Math.abs(ahead.path - (pathToSlits(apparatus) + slitFalloff)) < 1e-12, where)
    }
  }
  // On the bench the app opens with, the light is drawn as long as a slit is wide. 30 degrees off a slit's own axis,
  // to either side, the sine is a half and the light from the slit's two edges arrives half a wavelength apart,
  // which leaves 2 / pi of what goes straight ahead. 2 units out is four falloff distances, where the wave is down
  // to 1 / sqrt(1 + 4)
  assert.equal(drawnWavelength(defaultApparatus), slitWidth)
  for (const side of sides) {
    const slit = (side * defaultApparatus.slitSeparation) / 2
    const expected = (sourceWave(0, slit).strength * (2 / Math.PI)) / Math.sqrt(5)
    for (const toward of sides) {
      const off = slitWave(defaultApparatus, side, 2 * Math.cos(Math.PI / 6), slit + toward * 2 * Math.sin(Math.PI / 6))
      const where = `slit ${side}, off to side ${toward}`
      assert.ok(Math.abs(off.strength - expected) < 1e-12, `${where}: ${off.strength}, not ${expected}`)
      assert.ok(Math.abs(off.path - (pathToSlits(defaultApparatus) + 2)) < 1e-12, where)
    }
  }
  // Violet light is shorter than a slit is wide, so there is a direction in which the light from across the slit
  // wholly cancels: where the sine of the angle is the wavelength over the width. Short of it the wave is still
  // upright, and past it turned over, by a good twentieth of what goes straight ahead
  const violet: Apparatus = { slitSeparation: 1.2, wavelength: 400 }
  const dark = Math.asin(drawnWavelength(violet) / slitWidth)
  // How strong the left slit's wave is 3 units out, at an angle off the slit's own axis
  const sent = (angle: number) =>
    slitWave(violet, -1, 3 * Math.cos(angle), -violet.slitSeparation / 2 + 3 * Math.sin(angle)).strength
  assert.ok(Math.abs(sent(dark)) < 1e-12, `${sent(dark)}`)
  assert.ok(sent(dark - 0.1) > sent(0) / 20, `${sent(dark - 0.1)} of ${sent(0)}`)
  assert.ok(sent(dark + 0.1) < -sent(0) / 20, `${sent(dark + 0.1)} of ${sent(0)}`)
})

void test('the wave at a point rises and falls as a packet passes it', () => {
  // A point on the axis half way to the barrier, 2 units from the source
  const along = 2 - sourceDistance
  const { strength } = sourceWave(along, 0)
  const size = (age: number) => {
    const wave = waveAt(defaultApparatus, along, 0, age)
    return Math.hypot(wave.real, wave.imaginary)
  }
  // When the middle of a packet reaches the point, and how long the packet takes to travel its own length
  const passing = 2 / waveSpeed
  const length = packetLength / waveSpeed
  // As the middle passes, the wave there has its whole strength. Before and after, it is as much weaker as a bell
  // curve is that many standard deviations from its middle: exp(-1/2) of it at one packet length, and next to
  // nothing at six
  for (const lengths of [-3, -1, 0, 1, 3]) {
    const expected = strength * Math.exp(-(lengths * lengths) / 2)
    assert.ok(Math.abs(size(passing + lengths * length) - expected) < 1e-12, `${lengths} lengths after`)
  }
  assert.ok(size(passing + 6 * length) < 1e-7, `${size(passing + 6 * length)}`)
})

void test('the source and a slit agree on the wave at the centre of the slit, in strength and in phase', () => {
  for (const apparatus of benches) {
    for (const side of sides) {
      const slit = (side * apparatus.slitSeparation) / 2
      const arriving = sourceWave(0, slit)
      const leaving = slitWave(apparatus, side, 0, slit)
      assert.ok(Math.abs(leaving.strength - arriving.strength) < 1e-12, describe(apparatus))
      // The same path travelled is the same phase
      assert.ok(Math.abs(waveNumber(apparatus) * (leaving.path - arriving.path)) < 1e-9, describe(apparatus))
      assert.ok(Math.abs(arriving.path - pathToSlits(apparatus)) < 1e-12, describe(apparatus))
    }
  }
})

void test('the wave is the same on either side of the axis', () => {
  // Points in front of the barrier, at it and behind it, each at about the age its packet reaches it
  const points: [number, number, number][] = [
    [-3, 0.5, 0.3],
    [-1, 1.2, 0.9],
    [0, 0.6, 1.2],
    [1.5, 0.4, 1.6],
    [4, 2.5, 2.5],
    [6, 3.1, 3.1],
  ]
  for (const apparatus of benches) {
    for (const [along, across, age] of points) {
      const here = waveAt(apparatus, along, across, age)
      const mirrored = waveAt(apparatus, along, -across, age)
      const where = `${describe(apparatus)}, at ${along}, ${across}`
      // Not a wave too faint for a difference to show in
      assert.ok(Math.hypot(here.real, here.imaginary) > 1e-4, where)
      assert.ok(Math.abs(here.real - mirrored.real) < 1e-12, where)
      assert.ok(Math.abs(here.imaginary - mirrored.imaginary) < 1e-12, where)
    }
  }
})

void test('on the centre line behind the barrier the two slits send equal waves, which add to twice one', () => {
  for (const apparatus of benches) {
    for (const along of [0, 0.5, 2, screenDistance]) {
      const left = slitWave(apparatus, -1, along, 0)
      const right = slitWave(apparatus, 1, along, 0)
      const where = `${describe(apparatus)}, ${along} along`
      assert.ok(Math.abs(left.strength - right.strength) < 1e-12, where)
      assert.ok(Math.abs(left.path - right.path) < 1e-12, where)
      // As the packet's middle passes, its envelope is 1 and the two waves are in step. Far off a slit's own axis its
      // strength can be negative, the wave there being turned over, so it is the sizes that are compared
      const whole = waveAt(apparatus, along, 0, left.path / waveSpeed)
      assert.ok(Math.abs(Math.hypot(whole.real, whole.imaginary) - 2 * Math.abs(left.strength)) < 1e-9, where)
    }
  }
})

void test('the brightness of the screen is what one packet leaves at each point of it as it passes', () => {
  // The squared size of the wave at a point, added up over the time a packet takes to pass, is the screen's brightness
  // there times the area under the square of the packet's envelope, which is sqrt(pi) * packetLength / waveSpeed. Off
  // the axis the two slits' packets arrive a little apart, and interfere only as far as they overlap
  const envelopeArea = (Math.sqrt(Math.PI) * packetLength) / waveSpeed
  for (const apparatus of benches) {
    for (const across of [0, 0.63, -1.9, 3.3, -4.4]) {
      // From well before the packet arrives until well after it has passed, a thousandth of a second at a time
      let exposure = 0
      for (let i = 0; i < 5000; i++) {
        const wave = waveAt(apparatus, screenDistance, across, 1 + (i + 0.5) * 0.001)
        exposure += (wave.real * wave.real + wave.imaginary * wave.imaginary) * 0.001
      }
      const expected = envelopeArea * screenIntensity(apparatus, across)
      const where = `${describe(apparatus)}, at ${across}`
      assert.ok(Math.abs(exposure - expected) < 1e-9 * expected, `${where}: ${exposure}, not ${expected}`)
    }
  }
})

void test('the screen is brightest on the axis', () => {
  for (const apparatus of benches) {
    const centre = screenIntensity(apparatus, 0)
    for (let i = 0; i <= 9000; i++) {
      const across = -screenHalfWidth + i * 0.001
      assert.ok(screenIntensity(apparatus, across) <= centre, `${describe(apparatus)}, at ${across}`)
    }
  }
})

void test('the first dark fringe is where the two paths differ by half a wavelength', () => {
  for (const apparatus of benches) {
    const dark = firstDarkFringe(apparatus)
    assert.ok(Math.abs(pathDifference(apparatus, dark) - drawnWavelength(apparatus) / 2) < 1e-12, describe(apparatus))
    const here = screenIntensity(apparatus, dark)
    // The two waves cancel there but for their small difference in strength, and the little by which one packet's two
    // halves have slipped apart: about a hundredth of the centre's brightness is left
    assert.ok(here < screenIntensity(apparatus, 0) / 20, `${describe(apparatus)}: ${here}`)
    // Darker than a little to either side of it
    assert.ok(here < screenIntensity(apparatus, dark - 0.02), describe(apparatus))
    assert.ok(here < screenIntensity(apparatus, dark + 0.02), describe(apparatus))
  }
  // For a screen far from the slits the first dark fringe is near the wavelength times the screen's distance, over
  // twice the separation: on the bench the app opens with, 0.25 * 6 / 2.4 = 0.625
  assert.ok(Math.abs(firstDarkFringe(defaultApparatus) - 0.625) < 0.02, `${firstDarkFringe(defaultApparatus)}`)
})

void test('a longer wavelength or a narrower separation spaces the fringes wider', () => {
  const violet = firstDarkFringe({ slitSeparation: 1.2, wavelength: 400 })
  const green = firstDarkFringe({ slitSeparation: 1.2, wavelength: 550 })
  const red = firstDarkFringe({ slitSeparation: 1.2, wavelength: 700 })
  assert.ok(violet < green && green < red, `${violet}, ${green}, ${red}`)
  const narrow = firstDarkFringe({ slitSeparation: 0.8, wavelength: 550 })
  const wide = firstDarkFringe({ slitSeparation: 2, wavelength: 550 })
  assert.ok(narrow > green && green > wide, `${narrow}, ${green}, ${wide}`)
})

void test("a photon's light is the squared size of its wave, on both sides of the barrier", () => {
  for (const apparatus of benches) {
    for (const along of [-3.5, -2, -0.4, 0.3, 1.5, 3, 5.9]) {
      for (const across of [-3.1, -0.6, 0, 0.45, 2.2]) {
        for (const age of [0.4, 1, 1.6, 2.4, 3.1]) {
          const { real, imaginary } = waveAt(apparatus, along, across, age)
          const light = lightAt(apparatus, along, across, waveSpeed * age)
          const where = `${describe(apparatus)}, at ${along} along and ${across} across, aged ${age}`
          assert.ok(Math.abs(light - (real * real + imaginary * imaginary)) < 1e-12, where)
        }
      }
    }
  }
})

void test("a packet's light is its envelope squared, which is all of a photon's light in front of the barrier", () => {
  for (const travelled of [0.5, 2, 3.7]) {
    const age = travelled / waveSpeed
    assert.equal(packetLight(travelled, travelled), 1)
    // One packet length from its middle, the light has fallen to 1/e
    assert.ok(Math.abs(packetLight(travelled + packetLength, travelled) - Math.exp(-1)) < 1e-15)
    for (const ahead of [-1.1, -0.3, 0.6, 1.4]) {
      assert.ok(Math.abs(packetLight(travelled + ahead, travelled) - envelope(travelled + ahead, age) ** 2) < 1e-15)
    }
  }
  const source = sourceWave(-1.5, 0.7)
  assert.ok(Math.abs(lightAt(defaultApparatus, -1.5, 0.7, source.path) - source.strength ** 2) < 1e-15)
})

void test('where its two paths are equal a passing photon is four times as bright as one slit alone makes it', () => {
  for (const apparatus of benches) {
    const { strength, path } = slitWave(apparatus, -1, 4, 0)
    assert.ok(Math.abs(lightAt(apparatus, 4, 0, path) - 4 * strength * strength) < 1e-15, describe(apparatus))
  }
})

void test('the ripples all packets share turn as a wave does, and stay true after hours', () => {
  for (const apparatus of benches) {
    const period = (2 * Math.PI) / angularFrequency(apparatus)
    assert.equal(carrierTurn(apparatus, 0), 0)
    assert.ok(Math.abs(carrierTurn(apparatus, period / 4) - Math.PI / 2) < 1e-12, describe(apparatus))
    for (const time of [0.3, 7.25, 3600, 86400.5]) {
      const turn = carrierTurn(apparatus, time)
      assert.ok(turn >= 0 && turn < 2 * Math.PI, `${describe(apparatus)} at ${time} s`)
      // A whole number of periods later the ripples are where they were
      assert.ok(Math.abs(Math.cos(turn) - Math.cos(carrierTurn(apparatus, time + 40 * period))) < 1e-6)
    }
  }
})

void test("the shared ripples are a photon's own wave, turned by an angle that never changes in its flight", () => {
  const apparatus = defaultApparatus
  // A photon that left the source at this time, looked at on the axis in front of the barrier
  const departed = 1.37
  const { path, strength } = sourceWave(-1.2, 0)
  for (const time of [1.9, 2.3, 2.75]) {
    const age = time - departed
    const own = waveAt(apparatus, -1.2, 0, age)
    // Its own wave, turned back by the angle the shared ripples had turned through when it left
    const angle = angularFrequency(apparatus) * departed
    const turned = own.real * Math.cos(angle) + own.imaginary * Math.sin(angle)
    const phase = waveNumber(apparatus) * path - carrierTurn(apparatus, time)
    assert.ok(Math.abs(turned - strength * envelope(path, age) * Math.cos(phase)) < 1e-12, `at ${time} s`)
  }
})
