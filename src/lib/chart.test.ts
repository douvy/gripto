import assert from 'node:assert/strict'
import { test } from 'node:test'

import { controls, linePath, smoothPath } from './chart.ts'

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
