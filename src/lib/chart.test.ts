import assert from 'node:assert/strict'
import { test } from 'node:test'

import { agrees, controls, fit, latest, linePath, marks, nearest, prices, slight, smoothPath, standing, thin, undone, yearAgo, yearEnds } from './chart.ts'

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

test('prices: none for a line that ends the other way from its change', () => {
  // The file is redrawn about hourly, and in a fast hour it still ends below where it began
  // while the change is a gain. Set against that change its scale ran backward: the peak
  // was marked with a lower price than the trough.
  assert.equal(prices([20, 10, 80, 60], 100, 2.39), null)
  assert.equal(prices([60, 80, 10, 20], 100, -2.39), null)
  assert.equal(prices([60, 80, 10, 20], 100, 0), null)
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

test('fit sets a line into a box, its high on the top and its low on the bottom', () => {
  const at = fit([[10, -5], [20, 5], [30, 0]], 2, 102, 4, 24)
  assert.deepEqual(at, [[2, 4], [52, 24], [102, 14]])
})

test('fit runs a level line along the middle', () => {
  assert.deepEqual(fit([[0, 7], [5, 7]], 0, 10, 0, 20), [[0, 10], [10, 10]])
})

test('thin keeps both ends, the high and the low', () => {
  const pts: [number, number][] = Array.from({ length: 167 }, (_, i) => [i, Math.sin(i / 9) * 10])
  pts[61][1] = -40 // the high (y runs downward), between the points an even pick would take
  pts[130][1] = 55 // the low
  const few = thin(pts, 24)
  assert.ok(few.length <= 26 && few.length >= 22)
  assert.deepEqual(few[0], pts[0])
  assert.deepEqual(few[few.length - 1], pts[166])
  assert.ok(few.some((p) => p[1] === -40))
  assert.ok(few.some((p) => p[1] === 55))
  // In order still.
  assert.ok(few.every((p, i) => i === 0 || p[0] > few[i - 1][0]))
})

test('thin leaves a short line as it is', () => {
  const pts: [number, number][] = [[0, 1], [1, 2], [2, 3]]
  assert.equal(thin(pts, 24), pts)
})

test('agrees: a line that ends higher than it began goes with a gain only', () => {
  const rose = [50, 60, 20, 10] // y runs downward: ends 40 of 50 above its start
  assert.equal(agrees(rose, true), true)
  assert.equal(agrees(rose, false), false)
  const fell = [10, 5, 60, 55]
  assert.equal(agrees(fell, false), true)
  assert.equal(agrees(fell, true), false)
})

test('slight: a change under 1% either way', () => {
  assert.equal(slight(0.25), true)
  assert.equal(slight(-0.93), true)
  assert.equal(slight(1), false)
  assert.equal(slight(-4.2), false)
})

test('agrees: a line whose ends are nearly level goes with either', () => {
  const level = [30, 0, 100, 33] // ends 3 of 100 apart
  assert.equal(agrees(level, true), true)
  assert.equal(agrees(level, false), true)
  assert.equal(agrees([7, 7], false), true)
})

test('undone: the price a change began at', () => {
  assert.equal(undone(125, 25), 100)
  assert.equal(undone(50, -50), 100)
  assert.equal(undone(100, 0), 100)
  assert.equal(undone(100, null), null)
  assert.equal(undone(100, undefined), null)
  assert.equal(undone(100, -100), null)
  assert.equal(undone(0, 5), null)
})

test('latest: readings cut to the span, ending at the price now', () => {
  const rows: [number, number][] = [[0, 10], [10, 20], [20, 40], [30, 30]]
  // Begins between two readings: the first point is on the line between them.
  assert.deepEqual(latest(rows, 5, 35, 50), [[5, 15], [10, 20], [20, 40], [30, 30], [35, 50]])
  // Begins on a reading, or before the first: nothing is made up.
  assert.deepEqual(latest(rows, 10, 35, 50), [[10, 20], [20, 40], [30, 30], [35, 50]])
  assert.deepEqual(latest(rows, -5, 35, 50), [[0, 10], [10, 20], [20, 40], [30, 30], [35, 50]])
  // A reading at or after now gives way to the price now.
  assert.deepEqual(latest(rows, 10, 30, 50), [[10, 20], [20, 40], [30, 50]])
  // Readings that are all too old, or none: only the price now.
  assert.deepEqual(latest(rows, 40, 50, 7), [[50, 7]])
  assert.deepEqual(latest([], 0, 50, 7), [[50, 7]])
})

test('latest: begins at the price the span began at, where that is known', () => {
  const rows: [number, number][] = [[0, 10], [10, 20], [20, 40], [30, 30]]
  // In place of the point between two readings, and of a reading at that very moment.
  assert.deepEqual(latest(rows, 5, 35, 50, 12), [[5, 12], [10, 20], [20, 40], [30, 30], [35, 50]])
  assert.deepEqual(latest(rows, 10, 35, 50, 12), [[10, 12], [20, 40], [30, 30], [35, 50]])
  // With no readings in the span the line is its two ends.
  assert.deepEqual(latest(rows, 40, 50, 7, 9), [[40, 9], [50, 7]])
})

test('latest: a line that ends the way the change says, whatever the readings ended on', () => {
  // The readings stop an hour back, below where the day began; the price now is above it.
  const rows: [number, number][] = [[0, 100], [12, 96], [23, 97]]
  const line = latest(rows, 0, 24, 102)
  assert.ok(line[line.length - 1][1] > line[0][1])
})

test('yearAgo is the first price of a full year, and nothing for a shorter run', () => {
  const day = 864e5
  const year: [number, number][] = Array.from({ length: 365 }, (_, i) => [i * day, 30 + i])
  assert.equal(yearAgo(year), 30)
  // Four months of prices: not a year.
  assert.equal(yearAgo(year.slice(-120)), null)
  assert.equal(yearAgo([[0, 0], [364 * day, 5]]), null)
  assert.equal(yearAgo([]), null)
})

test('yearEnds: the lowest and highest of a year of prices', () => {
  assert.deepEqual(yearEnds([[0, 40], [1, 95], [2, 12], [3, 60]]), [12, 95])
  // A reading of nothing (a day CoinMarketCap had no price for) is not a low.
  assert.deepEqual(yearEnds([[0, 0], [1, 5], [2, 9]]), [5, 9])
  assert.equal(yearEnds([]), null)
  assert.equal(yearEnds([[0, 0]]), null)
})

test('standing: how far a price is above its low and below its high', () => {
  const s = standing([50, 200], 100)
  assert.deepEqual([s.low, s.high], [50, 200])
  assert.equal(s.above, 100)
  assert.equal(s.below, 50)
})

test('standing: a price past either end is that end, and 0% from it', () => {
  // Higher today than on any day of the year's readings.
  const top = standing([50, 200], 250)
  assert.equal(top.high, 250)
  assert.equal(top.below, 0)
  assert.equal(top.above, 400)
  // And lower.
  const foot = standing([50, 200], 40)
  assert.equal(foot.low, 40)
  assert.equal(foot.above, 0)
  assert.equal(foot.below, 80)
})
