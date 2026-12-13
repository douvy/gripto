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

// A chart file's line is only a shape: px, with no prices on it. Below this share of the
// line's height between its two ends, the ends are too nearly level to set a scale by.
const LEVEL = 0.08

/**
 * The price at each point of a chart file's line (`ys`: its y in px, running downward), or
 * null when it cannot be told. Two prices are known: the last point is the price `now`, and
 * the first is that with the span's change (`pct`, percent) undone. The file's scale is
 * taken to be even, so every other point lies on the straight line through those two. When
 * the two ends are nearly level a hair's difference in the file would swing the whole scale,
 * and there is no answer; nor is there if a price would come out at zero or less.
 */
export function prices(ys: number[], now: number, pct: number): number[] | null {
  if (ys.length < 2 || !(now > 0) || !(pct > -100) || !Number.isFinite(pct)) return null
  const first = ys[0]
  const last = ys[ys.length - 1]
  const height = Math.max(...ys) - Math.min(...ys)
  if (!height || Math.abs(first - last) < LEVEL * height) return null
  const perPx = (now / (1 + pct / 100) - now) / (first - last)
  const out = ys.map((y) => now + perPx * (y - last))
  return out.every((p) => p > 0 && Number.isFinite(p)) ? out : null
}

/** Which of `xs` (rising) is nearest to `x`: the point a finger at x is on. */
export function nearest(xs: number[], x: number): number {
  let lo = 0
  let hi = xs.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (xs[mid] <= x) lo = mid
    else hi = mid
  }
  return hi > lo && Math.abs(xs[hi] - x) < Math.abs(xs[lo] - x) ? hi : lo
}
