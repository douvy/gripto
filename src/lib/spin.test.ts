import assert from 'node:assert/strict'
import { test } from 'node:test'

import { BACK, MAX_SPEED, at, plan, speed } from './spin.ts'

test('a flick ends face-on, in the direction it went', () => {
  const s = plan(30, 1.2)
  assert.equal(s.to, 720)
  assert.equal(s.peak, 724)
  assert.equal(plan(-30, -1.2).to, -720)
  assert.equal(plan(-30, -1.2).peak, -724)
})

test('the coin leaves at the speed of the flick', () => {
  const s = plan(30, 1.2)
  assert.ok(Math.abs((at(s, 1) - at(s, 0)) / 1 - 1.2) < 0.01)
})

test('it slows all the way, passes face-on, then comes back', () => {
  const s = plan(0, 1)
  let before = at(s, 0)
  let step = Infinity
  for (let t = 50; t <= s.ms; t += 50) {
    const now = at(s, t)
    assert.ok(now > before)
    assert.ok(now - before < step)
    step = now - before
    before = now
  }
  assert.equal(at(s, s.ms), s.peak)
  assert.ok(at(s, s.ms + BACK / 2) < s.peak)
  assert.equal(at(s, s.ms + BACK), s.to)
  assert.equal(at(s, s.ms + BACK + 500), s.to)
})

test('a weak flick falls back to the face it left', () => {
  const s = plan(60, 0.1)
  assert.equal(s.to, 0)
  assert.equal(s.peak, -4)
  assert.equal(s.ms, 400)
})

test('a coin let go at rest goes to the nearest face', () => {
  assert.equal(plan(200, 0).to, 360)
  assert.equal(plan(170, 0).to, 0)
  assert.deepEqual(plan(0, 0), { from: 0, peak: 0, to: 0, ms: 400 })
})

test('a flick is no faster than the most a coin spins', () => {
  assert.deepEqual(plan(0, 50), plan(0, MAX_SPEED))
})

test('the speed of a pointer as it lets go', () => {
  const moves = [0, 16, 32, 48, 64].map((t) => ({ t, x: t * 0.5 }))
  assert.equal(speed(moves, 70), 0.5)
  assert.equal(speed(moves, 200), 0) // it stopped, then let go
  assert.equal(speed([], 10), 0)
  assert.equal(speed([{ t: 0, x: 5 }], 10), 0)
  // Only the last tenth of a second counts: the slow start is left out.
  const late = [{ t: 0, x: 0 }, { t: 300, x: 3 }, { t: 350, x: 53 }]
  assert.equal(speed(late, 360), 1)
})
