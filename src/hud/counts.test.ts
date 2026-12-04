import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countText } from './counts.ts'

void test('without the detector the readout is the photons landed alone', () => {
  assert.equal(countText(0, null), '0 landed')
  assert.equal(countText(37, null), '37 landed')
})

void test('with the detector on, the readout adds how many were found at each slit', () => {
  assert.equal(countText(12, { left: 5, right: 7 }), '12 landed · left slit 5 · right slit 7')
})

void test('thousands are grouped with commas', () => {
  assert.equal(countText(12345, { left: 1000, right: 999 }), '12,345 landed · left slit 1,000 · right slit 999')
})
