import assert from 'node:assert/strict'
import { test } from 'node:test'

import { best } from './peek.ts'

test('the best performer of the cards', () => {
  assert.deepEqual(best([1.2, -3, 4.5, 0.1]), { at: 2, mood: 'up' })
})

test('when all are down, the one that is down the least', () => {
  assert.deepEqual(best([-4, -0.3, -2]), { at: 1, mood: 'down' })
})

test('flat is not down', () => {
  assert.deepEqual(best([-1, 0, -2]), { at: 1, mood: 'up' })
})

test('the first of two that tie', () => {
  assert.deepEqual(best([2, 5, 5, 1]), { at: 1, mood: 'up' })
})

test('a coin with no figure is passed over', () => {
  assert.deepEqual(best([null, -2, null]), { at: 1, mood: 'down' })
  assert.deepEqual(best([NaN, 1]), { at: 1, mood: 'up' })
  assert.equal(best([null, null]), null)
  assert.equal(best([]), null)
})

test('every card given is looked at, however many', () => {
  assert.deepEqual(best([1, 2, 3, 2, 1, 99]), { at: 5, mood: 'up' })
  assert.deepEqual(best([null, null, null, null, null, null, null, null, -7]), { at: 8, mood: 'down' })
})
