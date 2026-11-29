import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mulberry32, standardNormals } from './random.ts'

void test('a seed replays the same draws, all in [0, 1)', () => {
  const a = mulberry32(42)
  const b = mulberry32(42)
  const other = mulberry32(43)
  const draws = Array.from({ length: 1000 }, () => a())
  assert.deepEqual(
    Array.from({ length: 1000 }, () => b()),
    draws,
  )
  assert.notDeepEqual(
    Array.from({ length: 1000 }, () => other()),
    draws,
  )
  assert.ok(draws.every((x) => x >= 0 && x < 1))
})

void test('the generator is mulberry32, draw for draw', () => {
  // The first three draws of the seed 1. A slip in one of the generator's constants would still spread its draws
  // evenly, so nothing but the draws themselves would show it
  const random = mulberry32(1)
  assert.deepEqual([random(), random(), random()], [0.6270739405881613, 0.002735721180215478, 0.5274470399599522])
})

void test('standard normals have a mean near 0 and a variance near 1, and a pair are independent', () => {
  const random = mulberry32(3)
  const pairs = 50000
  let sum = 0
  let squares = 0
  let products = 0
  let within = 0
  for (let i = 0; i < pairs; i++) {
    const [first, second] = standardNormals(random)
    sum += first + second
    squares += first * first + second * second
    products += first * second
    if (Math.abs(first) < 1) within++
    if (Math.abs(second) < 1) within++
  }
  const draws = 2 * pairs
  const mean = sum / draws
  const variance = squares / draws - mean * mean
  // Over this many draws the mean wanders by about 0.003 and the variance by about 0.005, so three times as far
  // out is no accident
  assert.ok(Math.abs(mean) < 0.01, `mean ${mean}`)
  assert.ok(Math.abs(variance - 1) < 0.015, `variance ${variance}`)
  // Independent draws are as often on the same side of 0 as on opposite sides, so their products average nothing
  assert.ok(Math.abs(products / pairs) < 0.02, `covariance ${products / pairs}`)
  // 68.27% of a bell curve lies within one standard deviation of its mean
  assert.ok(Math.abs(within / draws - 0.6827) < 0.01, `within one ${within / draws}`)
})

void test('standard normals are finite at both ends of what a generator can draw', () => {
  // A draw of exactly 0, whose logarithm is endless, and the largest draw short of 1
  for (const draw of [0, 1 - 2 ** -53]) {
    const [first, second] = standardNormals(() => draw)
    assert.ok(Number.isFinite(first) && Number.isFinite(second), `${draw}: ${first}, ${second}`)
  }
})

void test('a pair of standard normals takes two draws, in order', () => {
  const random = mulberry32(8)
  const replay = mulberry32(8)
  standardNormals(random)
  replay()
  replay()
  assert.equal(random(), replay())
})
