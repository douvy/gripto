import assert from 'node:assert/strict'
import { test } from 'node:test'

import { controls, linePath, marks, nearest, prices, smoothPath } from './chart.ts'

const ZIGZAG: [number, number][] = [
  [0, 10],
  [10, 40],
  [20, 38],
  [30, 5],
  [40, 5],
  [50, 60],
  [60, 61],
  [70, 20],
]

test('linePath goes straight from point to point', () => {
  assert.equal(linePath([[0, 1], [2, 3.25], [4, 5]]), 'M0.0 1.0L2.0 3.3L4.0 5.0')
})

test('controls keep every stretch between its two points: no peak or dip is added', () => {
  const cs = controls(ZIGZAG)
  assert.equal(cs.length, ZIGZAG.length - 1)
  cs.forEach(([ax, ay, bx, by], i) => {
    const [x0, y0] = ZIGZAG[i]
    const [x1, y1] = ZIGZAG[i + 1]
    const [lo, hi] = [Math.min(y0, y1) - 1e-9, Math.max(y0, y1) + 1e-9]
    assert.ok(ay >= lo && ay <= hi && by >= lo && by <= hi, `stretch ${i} leaves its points`)
    assert.ok(ax > x0 && ax < bx && bx < x1, `stretch ${i} doubles back`)
  })
})

test('controls pass a high or a low level', () => {
  const cs = controls(ZIGZAG)
  // [10, 40] is a high: the stretch into it ends level, and the one out of it starts level.
  assert.equal(cs[0][3], 40)
  assert.equal(cs[1][1], 40)
})

test('smoothPath starts at the first point and ends at the last', () => {
  const d = smoothPath(ZIGZAG)
  assert.ok(d.startsWith('M0.0 10.0C'))
  assert.ok(d.endsWith(' 70.0 20.0'))
  assert.equal(d.split('C').length - 1, ZIGZAG.length - 1)
})

test('one point or none is no curve', () => {
  assert.equal(smoothPath([]), '')
  assert.equal(smoothPath([[3, 4]]), 'M3.0 4.0')
  assert.deepEqual(controls([[3, 4]]), [])
})

test('prices reads the scale from the two ends of the line', () => {
  // y runs downward: 80 is the lowest price on the chart, 20 the highest. Up 25% to $100.
  const got = prices([80, 50, 20, 40], 100, 25)
  assert.ok(got)
  // First point $80 at y 80, last $100 at y 40: half a dollar a px.
  assert.deepEqual(got.map((p) => Math.round(p * 100) / 100), [80, 95, 110, 100])
})

test('prices works for a span that fell', () => {
  const got = prices([10, 30, 50], 50, -50)
  assert.ok(got)
  assert.deepEqual(got.map(Math.round), [100, 75, 50])
})

test('prices has no answer when the ends are level, or the line is flat', () => {
  assert.equal(prices([50, 10, 90, 52], 100, 0.1), null)
  assert.equal(prices([50, 50, 50], 100, 5), null)
})

test('prices has no answer for a price at or below zero, or a change that cannot be undone', () => {
  // Ends a long way apart in price, close in px: the low in between would be below zero.
  assert.equal(prices([40, 400, 30], 100, 900), null)
  assert.equal(prices([10, 20], 100, -100), null)
  assert.equal(prices([10, 20], 0, 5), null)
  assert.equal(prices([10], 100, 5), null)
})

test('nearest finds the point a finger is on', () => {
  const xs = [0, 10, 20, 40]
  assert.equal(nearest(xs, -5), 0)
  assert.equal(nearest(xs, 4), 0)
  assert.equal(nearest(xs, 6), 1)
  assert.equal(nearest(xs, 29), 2)
  assert.equal(nearest(xs, 31), 3)
  assert.equal(nearest(xs, 999), 3)
  assert.equal(nearest([7], 100), 0)
})

// A chart 300 wide whose line ends at x 200, figures 60 wide, written 6 over a high and 13
// under a low.
const mark = (at: [number, number][]) => marks(at, () => 60, 200, 6, 13)

test('marks puts the high over its point and the low under its point', () => {
  const [high, low] = mark([
    [0, 60],
    [60, 15],
    [120, 117],
    [200, 70],
  ])
  assert.deepEqual(high, { i: 1, high: true, x: 60, y: 15, cx: 60, base: 9, half: 30, bead: true })
  assert.deepEqual(low, { i: 2, high: false, x: 120, y: 117, cx: 120, base: 130, half: 30, bead: true })
})

test('marks keeps a figure inside the chart when its point is at an end', () => {
  const [high, low] = mark([
    [0, 15],
    [100, 60],
    [190, 117],
    [200, 60],
  ])
  assert.equal(high.cx, 30) // not centred on x 0: it would run off the left
  assert.equal(low.cx, 170) // not centred on x 190: it would run past the line's end
})

test('marks leaves out a high or a low that is the price now', () => {
  const rising = mark([
    [0, 117],
    [100, 60],
    [200, 15],
  ])
  assert.deepEqual(rising.map((m) => m.high), [false])
  const falling = mark([
    [0, 15],
    [100, 60],
    [200, 117],
  ])
  assert.deepEqual(falling.map((m) => m.high), [true])
})

test('marks leaves out a figure that would touch the ring round the price now', () => {
  // The high is just before the end and the end is just under it: its figure would sit on the ring.
  const crowded = mark([
    [0, 117],
    [190, 15],
    [200, 20],
  ])
  assert.deepEqual(crowded.map((m) => m.high), [false])
  // The same high with the end far below it: clear.
  const clear = mark([
    [0, 117],
    [190, 15],
    [200, 60],
  ])
  assert.deepEqual(clear.map((m) => m.high), [true, false])
})

test('marks gives no bead to a point inside the ring round the price now', () => {
  // The low is the point before the end, a few px from it: its figure is clear below, its bead is not.
  const [high, low] = mark([
    [0, 15],
    [196, 117],
    [200, 110],
  ])
  assert.equal(high.bead, true)
  assert.equal(low.bead, false)
  assert.equal(low.cx, 170)
})

test('marks has nothing to say about a level line', () => {
  assert.deepEqual(mark([[0, 50], [100, 50], [200, 50]]), [])
  assert.deepEqual(mark([[0, 50]]), [])
})
