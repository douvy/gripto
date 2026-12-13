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

// The ring round the dot at the line's end (flip-list.tsx), with a little air: a mark's
// figure keeps out of it.
const TIP = 12
// A figure's height above its baseline, and what hangs below it (10px mono).
const [RISE, DROP] = [8, 2]

/** A chart's high or low, and where its figure is written: see `marks`. */
export type Mark = {
  /** Which point it is. */
  i: number
  high: boolean
  /** The point itself (px). */
  x: number
  y: number
  /** The figure: its middle across, and its baseline. */
  cx: number
  base: number
  /** Half the figure's width. */
  half: number
  /** Whether the point gets its bead: not when it lies inside the ring round the line's end. */
  bead: boolean
}

/**
 * Where a chart's high and low are marked: the highest point with its figure over it, the
 * lowest with its figure under it, each centred on its point unless that would run it past
 * the chart's left end or past where the line ends (`right`). `at` is the line in px, y
 * running downward; `width(i)` is how wide the figure for point i is; `over` and `under` are
 * how far the baseline is put above a high and below a low.
 *
 * Neither is marked on a level line. And one is left out when it would only repeat or crowd
 * the price now, which the chart already says at the line's end: when the last point is
 * itself the high or the low, and when the figure would touch the ring round the end's dot.
 * A point that lies inside that ring keeps its figure and loses its bead (`bead`).
 */
export function marks(at: [number, number][], width: (i: number) => number, right: number, over: number, under: number): Mark[] {
  if (at.length < 2) return []
  const ys = at.map((p) => p[1])
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)]
  if (top === bottom) return []
  const [ex, ey] = at[at.length - 1]
  const out: Mark[] = []
  for (const high of [true, false]) {
    const i = ys.indexOf(high ? top : bottom)
    if (i === at.length - 1) continue
    const [x, y] = at[i]
    const half = width(i) / 2
    const cx = Math.max(half, Math.min(right - half, x))
    const base = high ? y - over : y + under
    const clear = cx + half <= ex - TIP || cx - half >= ex + TIP || base + DROP <= ey - TIP || base - RISE >= ey + TIP
    if (clear) out.push({ i, high, x, y, cx, base, half, bead: Math.hypot(x - ex, y - ey) >= TIP })
  }
  return out
}
