import assert from 'node:assert/strict'
import { test } from 'node:test'

import { AWAY, DOWN, REST, tell, type Legend, type Told } from './legend.ts'

/** Tells it each thing in turn. The legend after the last, and the wait the last asked for. */
function after(...told: Told[]): [Legend, number | null] {
  let s = DOWN
  let wait: number | null = null
  for (const t of told) [s, wait] = tell(s, t)
  return [s, wait]
}

test('the pointer on it is a look: up, with no clock', () => {
  const [s, wait] = after('enter')
  assert.equal(s.up, true)
  assert.equal(s.kept, false)
  assert.equal(wait, null)
})

test('a look goes a moment after the pointer leaves', () => {
  const [s, wait] = after('enter', 'leave')
  assert.equal(s.up, true)
  assert.equal(wait, AWAY)
  assert.equal(after('enter', 'leave', 'time')[0].up, false)
})

test('back on it before the moment is up, it stays', () => {
  const [s, wait] = after('enter', 'leave', 'enter')
  assert.equal(s.up, true)
  assert.equal(wait, null)
  // A wait that was already over when the pointer came back changes nothing.
  assert.equal(after('enter', 'leave', 'enter', 'time')[0].up, true)
})

test('a press keeps it: it stays when the pointer leaves', () => {
  const [s, wait] = after('enter', 'press', 'leave')
  assert.equal(s.up, true)
  assert.equal(s.kept, true)
  assert.equal(wait, null)
  assert.equal(after('enter', 'press', 'leave', 'time')[0].up, true)
})

test('a second press sends it away, and the pointer still on the ? does not bring it back', () => {
  const [s] = after('enter', 'press', 'press')
  assert.equal(s.up, false)
  assert.equal(s.kept, false)
  assert.equal(s.spent, true)
  // Still there: a move over the ? is told as nothing, and any stray 'enter' is no look.
  assert.equal(after('enter', 'press', 'press', 'enter')[0].up, false)
  // Off it and on again: a look.
  assert.equal(after('enter', 'press', 'press', 'leave', 'enter')[0].up, true)
})

test('pressed again while it is still on the ?, it is kept again', () => {
  const [s] = after('enter', 'press', 'press', 'press')
  assert.equal(s.up, true)
  assert.equal(s.kept, true)
})

test('a press elsewhere on the page is not told to it at all: kept, it stays through keys and time', () => {
  const [s, wait] = after('enter', 'press', 'leave', 'key', 'time')
  assert.equal(s.up, true)
  assert.equal(wait, null)
})

test('the keyboard brings it up in passing, and each key starts the wait again', () => {
  const [s, wait] = after('key')
  assert.equal(s.up, true)
  assert.equal(s.kept, false)
  assert.equal(wait, REST)
  assert.equal(after('key', 'key')[1], REST)
  assert.equal(after('key', 'time')[0].up, false)
})

test('up in passing with the pointer on it, it waits for the pointer and not the clock', () => {
  assert.equal(after('enter', 'key')[1], null)
  assert.equal(after('key', 'enter', 'time')[0].up, true)
  assert.equal(after('key', 'enter', 'leave')[1], AWAY)
})

test('up in passing, a press on the ? keeps it (Enter, with the focus there)', () => {
  const [s, wait] = after('key', 'press')
  assert.equal(s.kept, true)
  assert.equal(wait, null)
  assert.equal(after('key', 'press', 'time')[0].up, true)
})

test('the ? key keeps it when it is down, and dismisses it when it is up, however it came', () => {
  assert.deepEqual(after('help')[0], { up: true, kept: true, over: false, spent: false })
  assert.equal(after('help', 'help')[0].up, false)
  assert.equal(after('key', 'help')[0].up, false)
  assert.equal(after('enter', 'help')[0].up, false)
  // Dismissed from under the pointer, the pointer does not bring it back.
  assert.equal(after('enter', 'help', 'enter')[0].up, false)
})

test('Esc sends it away, kept or not, and is nothing to it when it is down', () => {
  assert.equal(after('help', 'esc')[0].up, false)
  assert.equal(after('help', 'esc')[0].kept, false)
  assert.equal(after('key', 'esc')[0].up, false)
  assert.deepEqual(after('esc'), [DOWN, null])
})

test('sent away from under the pointer, a key still shows it in passing', () => {
  const [s, wait] = after('enter', 'press', 'press', 'key')
  assert.equal(s.up, true)
  assert.equal(wait, REST)
  assert.equal(after('enter', 'press', 'press', 'key', 'time')[0].up, false)
})
