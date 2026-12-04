import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mulberry32 } from '../experiment/random.ts'
import { firstToCopy, ringStretches, type Stretch } from './hitRing.ts'

// Two empty stretches to be filled in
function blankStretches(): [Stretch, Stretch] {
  return [
    { start: -1, count: -1 },
    { start: -1, count: -1 },
  ]
}

// The stretches a call filled in, as plain pairs
function filled(first: number, last: number, capacity: number, stride: number): [number, number][] {
  const stretches = blankStretches()
  const used = ringStretches(first, last, capacity, stride, stretches)
  return stretches.slice(0, used).map(({ start, count }) => [start, count])
}

void test('a copy takes every hit written since it last took one', () => {
  assert.equal(firstToCopy(0, 5, 100), 0)
  assert.equal(firstToCopy(40, 90, 100), 40)
  assert.equal(firstToCopy(90, 90, 100), 90)
})

void test('when more than a ring was written since the last copy, only the newest ring is taken', () => {
  assert.equal(firstToCopy(0, 250, 100), 150)
  assert.equal(firstToCopy(120, 260, 100), 160)
  assert.equal(firstToCopy(160, 260, 100), 160)
})

void test('nothing new fills no stretch', () => {
  assert.deepEqual(filled(7, 7, 10, 3), [])
})

void test('hits that stay within the ring fill one stretch, scaled by the numbers each takes', () => {
  assert.deepEqual(filled(0, 4, 10, 3), [[0, 12]])
  assert.deepEqual(filled(12, 15, 10, 3), [[6, 9]])
  // Hits that end exactly at the ring's end don't start again at its beginning
  assert.deepEqual(filled(16, 20, 10, 3), [[18, 12]])
})

void test('hits that run past the ring end fill a stretch to its end and one from its beginning', () => {
  assert.deepEqual(filled(8, 13, 10, 3), [
    [24, 6],
    [0, 9],
  ])
  assert.deepEqual(filled(29, 31, 10, 1), [
    [9, 1],
    [0, 1],
  ])
})

void test('a ring or more of new hits fills the whole array in one stretch', () => {
  assert.deepEqual(filled(3, 13, 10, 3), [[0, 30]])
  assert.deepEqual(filled(0, 25, 10, 2), [[0, 20]])
})

void test('a copy kept up by these rules matches the ring, whatever the batches it is written in', () => {
  const random = mulberry32(11)
  const capacity = 17
  const stride = 2
  const ring = new Float64Array(capacity * stride)
  const copy = new Float64Array(capacity * stride)
  const sent = new Float64Array(capacity * stride)
  const stretches = blankStretches()
  let written = 0
  let copied = 0
  for (let round = 0; round < 2000; round++) {
    // A batch of new hits, now and then more than the ring holds, each hit's numbers its count and its count's half
    const batch = Math.floor(random() < 0.05 ? random() * 3 * capacity : random() * 6)
    for (let i = 0; i < batch; i++) {
      const slot = (written % capacity) * stride
      ring[slot] = written
      ring[slot + 1] = written / 2
      written++
    }
    // The copy takes what is new, slot by slot, and sends only the stretches that changed
    const first = firstToCopy(copied, written, capacity)
    for (let i = first; i < written; i++) {
      const slot = (i % capacity) * stride
      copy[slot] = ring[slot]
      copy[slot + 1] = ring[slot + 1]
    }
    const used = ringStretches(first, written, capacity, stride, stretches)
    for (let i = 0; i < used; i++) {
      const { start, count } = stretches[i]
      sent.set(copy.subarray(start, start + count), start)
    }
    copied = written
    // Every slot in use holds what the ring holds, in the copy and on the far side of the stretches sent
    const inUse = Math.min(written, capacity) * stride
    assert.deepEqual(copy.subarray(0, inUse), ring.subarray(0, inUse), `round ${round}`)
    assert.deepEqual(sent.subarray(0, inUse), ring.subarray(0, inUse), `round ${round}`)
  }
})
