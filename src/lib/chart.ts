// The path of a chart line through points that are already in px: x rising, y running down.

const n1 = (v: number) => v.toFixed(1)

/** Straight from point to point: for a line with points enough to be a shape on its own. */
export function linePath(pts: [number, number][]): string {
  return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${n1(x)} ${n1(y)}`).join('')
}

/**
 * The two control points of each stretch of a smooth curve through the points: a monotone
 * cubic (Fritsch and Carlson's). Between two points the curve never goes above the higher or
 * below the lower, so smoothing a sparse line draws no peak or dip that the data does not
 * have: a point that is a high or a low is passed level, and the slope at any other is held
 * to three times the gentler of the two stretches beside it.
 */
export function controls(pts: [number, number][]): [number, number, number, number][] {
  const n = pts.length
  if (n < 2) return []
  const slope = (i: number) => (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0] || 1)
  const m = pts.map((_, i) => {
    if (i === 0) return slope(0)
    if (i === n - 1) return slope(n - 2)
    const [a, b] = [slope(i - 1), slope(i)]
    if (a * b <= 0) return 0
    return Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.abs(a), 3 * Math.abs(b))
  })
  return pts.slice(0, -1).map(([x, y], i) => {
    const third = (pts[i + 1][0] - x) / 3
    return [x + third, y + m[i] * third, pts[i + 1][0] - third, pts[i + 1][1] - m[i + 1] * third]
  })
}

/** A smooth curve through the points (see `controls`). */
export function smoothPath(pts: [number, number][]): string {
  if (!pts.length) return ''
  const cs = controls(pts)
  return `M${n1(pts[0][0])} ${n1(pts[0][1])}` + cs.map(([ax, ay, bx, by], i) => `C${n1(ax)} ${n1(ay)} ${n1(bx)} ${n1(by)} ${n1(pts[i + 1][0])} ${n1(pts[i + 1][1])}`).join('')
}
