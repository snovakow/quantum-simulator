import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wavelengthColour } from './colour.ts'

void test('light of 550 nanometres is mostly green, of 650 mostly red and of 450 mostly blue', () => {
  const [greenRed, greenGreen, greenBlue] = wavelengthColour(550)
  assert.ok(greenGreen > greenRed && greenGreen > greenBlue, `550: ${greenRed}, ${greenGreen}, ${greenBlue}`)
  const [redRed, redGreen, redBlue] = wavelengthColour(650)
  assert.ok(redRed > 2 * redGreen && redRed > 2 * redBlue, `650: ${redRed}, ${redGreen}, ${redBlue}`)
  const [blueRed, blueGreen, blueBlue] = wavelengthColour(450)
  assert.ok(blueBlue > 2 * blueRed && blueBlue > 2 * blueGreen, `450: ${blueRed}, ${blueGreen}, ${blueBlue}`)
})

void test('every channel stays between 0 and 1, across the spectrum and beyond it', () => {
  for (let nanometres = 300; nanometres <= 800; nanometres++) {
    for (const channel of wavelengthColour(nanometres)) {
      assert.ok(channel >= 0 && channel <= 1, `${nanometres}: ${channel}`)
    }
  }
})

void test('the light fades toward 400 and 700 nanometres, but never away', () => {
  const brightest = (nanometres: number) => Math.max(...wavelengthColour(nanometres))
  // Full across the middle of the spectrum
  for (let nanometres = 440; nanometres <= 645; nanometres++) assert.equal(brightest(nanometres), 1, `${nanometres}`)
  // Dimmer step by step toward each end of what the panel offers, where it is at its dimmest
  for (let nanometres = 400; nanometres < 440; nanometres++) {
    assert.ok(brightest(nanometres) < brightest(nanometres + 1), `${nanometres}`)
  }
  for (let nanometres = 645; nanometres < 700; nanometres++) {
    assert.ok(brightest(nanometres) > brightest(nanometres + 1), `${nanometres}`)
  }
  assert.ok(Math.abs(brightest(400) - 0.35) < 1e-12)
  assert.ok(Math.abs(brightest(700) - 0.35) < 1e-12)
  for (let nanometres = 300; nanometres <= 800; nanometres++) {
    assert.ok(brightest(nanometres) >= 0.35 - 1e-12, `${nanometres}: ${brightest(nanometres)}`)
  }
})

void test('beyond the ends of the spectrum the colour holds: as violet as light gets, and one red', () => {
  // The dimmest violet, red and blue alike, from 380 nanometres down
  assert.deepEqual(wavelengthColour(380), [0.35, 0, 0.35])
  for (const nanometres of [379, 300, 100]) {
    assert.deepEqual(wavelengthColour(nanometres), wavelengthColour(380), `${nanometres}`)
  }
  // And the dimmest red from 700 up
  assert.deepEqual(wavelengthColour(700), [0.35, 0, 0])
  for (const nanometres of [701, 800, 2000]) {
    assert.deepEqual(wavelengthColour(nanometres), wavelengthColour(700), `${nanometres}`)
  }
})

void test('the colour changes smoothly along the spectrum', () => {
  // The steepest any channel runs is from cyan to green, where the blue drains away over 20 nanometres
  let last = wavelengthColour(300)
  for (let nanometres = 300.5; nanometres <= 800; nanometres += 0.5) {
    const now = wavelengthColour(nanometres)
    now.forEach((channel, i) => assert.ok(Math.abs(channel - last[i]) < 0.03, `${nanometres}: ${channel}`))
    last = now
  }
})
