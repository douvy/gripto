import assert from 'node:assert/strict'
import { test } from 'node:test'

import { SEEN_MAX, parseSeen, seamAt, snapshot } from './seen.ts'

const NOW = 1_800_000_000_000

test('parseSeen reads the stored prices by coin id', () => {
  const seen = parseSeen(`{"at":${NOW - 60_000},"coins":{"1":45674.37,"1027":1384.29}}`, NOW)
  assert.equal(seen?.at, NOW - 60_000)
  assert.deepEqual([...(seen?.prices ?? [])], [[1, 45674.37], [1027, 1384.29]])
})

test('parseSeen gives nothing for nothing stored, for broken JSON and for another shape', () => {
  for (const raw of [null, '', '{"at":', '[1,2]', '"x"', '7', '{"coins":{"1":5}}', `{"at":"${NOW}","coins":{"1":5}}`, `{"at":${NOW},"coins":[5]}`, `{"at":${NOW}}`]) {
    assert.equal(parseSeen(raw, NOW), null, String(raw))
  }
})

test('parseSeen leaves out a coin whose id or price cannot be one, and keeps the rest', () => {
  const seen = parseSeen(`{"at":${NOW},"coins":{"1":45674.37,"x":5,"0":5,"-3":5,"1.5":5,"74":"12","825":0,"52":-1,"5426":null,"2":0.0000032}}`, NOW)
  assert.deepEqual([...(seen?.prices ?? [])], [[1, 45674.37], [2, 0.0000032]])
})

test('parseSeen gives nothing for a snapshot over a week old, and reads one just under', () => {
  const coins = '"coins":{"1":5}'
  assert.equal(parseSeen(`{"at":${NOW - SEEN_MAX - 1},${coins}}`, NOW), null)
  assert.equal(parseSeen(`{"at":${NOW - SEEN_MAX + 1},${coins}}`, NOW)?.prices.size, 1)
})

test('parseSeen stops at 150 coins', () => {
  const coins = Object.fromEntries(Array.from({ length: 400 }, (_, i) => [i + 1, 1]))
  assert.equal(parseSeen(JSON.stringify({ at: NOW, coins }), NOW)?.prices.size, 150)
})

test('snapshot is read back by parseSeen as it was written', () => {
  const rows = [
    { id: 1, price: 45674.37 },
    { id: 33093, price: 0.0000032 },
  ]
  const seen = parseSeen(snapshot(rows, NOW), NOW)
  assert.equal(seen?.at, NOW)
  assert.deepEqual([...(seen?.prices ?? [])], [[1, 45674.37], [33093, 0.0000032]])
})

test('seamAt says how far along a chart the last look falls', () => {
  const DAY = 864e5
  assert.equal(seamAt(NOW - DAY / 4, NOW, DAY), 0.75)
  assert.ok(Math.abs((seamAt(NOW - 6 * DAY, NOW, 7 * DAY) ?? 0) - 1 / 7) < 1e-9)
})

test('seamAt puts a look from before the chart began at its start', () => {
  const DAY = 864e5
  assert.equal(seamAt(NOW - DAY, NOW, DAY), 0)
  assert.equal(seamAt(NOW - 3 * DAY, NOW, DAY), 0)
})

test('seamAt gives nothing for a look that is not in the past', () => {
  const DAY = 864e5
  assert.equal(seamAt(NOW, NOW, DAY), null)
  assert.equal(seamAt(NOW + 5000, NOW, DAY), null)
})
