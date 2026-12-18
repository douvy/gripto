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

/**
 * A chart's points set into a box: x from `left` to `right`, y from `top` to `bottom` (px, y
 * running downward as in the points). Its highest point is on `top`, its lowest on `bottom`,
 * nothing is stretched past either, and a line that does not move at all runs along the middle.
 */
export function fit(pts: [number, number][], left: number, right: number, top: number, bottom: number): [number, number][] {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return pts.map(([x, y]) => [left + ((x - x0) / (x1 - x0 || 1)) * (right - left), y1 === y0 ? (top + bottom) / 2 : top + ((y - y0) / (y1 - y0)) * (bottom - top)])
}

/**
 * At most about `max` of a line's points, evenly taken, for drawing it small: a week's 167
 * points in a chart 50px wide are more than its pixels. The first and the last are always
 * kept (the last is the price now), and so are the highest and the lowest, so the small
 * chart peaks and bottoms where the big one does.
 */
export function thin(pts: [number, number][], max: number): [number, number][] {
  if (pts.length <= max || max < 2) return pts
  const ys = pts.map((p) => p[1])
  const keep = new Set([0, pts.length - 1, ys.indexOf(Math.min(...ys)), ys.indexOf(Math.max(...ys))])
  const step = (pts.length - 1) / (max - 1)
  for (let k = 1; k < max - 1; k++) keep.add(Math.round(k * step))
  return pts.filter((_, i) => keep.has(i))
}

// A chart file's line is only a shape: px, with no prices on it. Below this share of the
// line's height between its two ends, the ends are too nearly level to set a scale by.
const LEVEL = 0.08

const NEARLY_A_YEAR = 350 * 864e5

/**
 * What a coin cost a year ago, from its year of prices (`[ms, dollars]`, oldest first), or
 * null if they do not go back a year: a coin listed four months ago has four months of
 * them, and its change since then is not its change over a year.
 */
export function yearAgo(rows: [number, number][]): number | null {
  if (rows.length < 2 || rows[rows.length - 1][0] - rows[0][0] < NEARLY_A_YEAR) return null
  return rows[0][1] > 0 ? rows[0][1] : null
}

/**
 * The lowest and the highest a coin has cost over its year of prices (`[ms, dollars]`), or
 * null if none of them is above zero. They are one reading a day: a high or a low that was
 * reached and left inside a day is not among them.
 */
export function yearEnds(rows: [number, number][]): [low: number, high: number] | null {
  let low = Infinity
  let high = 0
  for (const [, usd] of rows) {
    if (!(usd > 0)) continue
    if (usd < low) low = usd
    if (usd > high) high = usd
  }
  return high > 0 ? [low, high] : null
}

/**
 * A price with a change (percent) undone: what the coin cost when the change began. Null
 * where there is no change (a coin newer than the span), or none that can be undone.
 */
export function undone(now: number, pct: number | null | undefined): number | null {
  if (pct === null || pct === undefined || !Number.isFinite(pct) || !(pct > -100) || !(now > 0)) return null
  return now / (1 + pct / 100)
}

/**
 * A span of a coin's prices as it stands now: `rows` (`[ms, y]`, oldest first, a reading
 * every hour or so) cut to begin at `from` and made to end at `now` with `y`, the price now.
 * The readings are fetched once and kept, and the newest of them is already minutes old, so
 * as they come they neither begin where the span begins nor end at the price beside them.
 * Readings from `now` on are dropped: the price now is the later word.
 *
 * `first`, the price the span began at where that is known (the price now with the span's
 * change undone): the line begins with it. Without it, where `from` falls between two
 * readings the first point is on the straight line between them, which is not sure enough
 * to stand beside a change: on a day when prices fell fast a day before, a line begun that
 * way was 3.8% from where the change said the coin had been.
 */
export function latest(rows: [number, number][], from: number, now: number, y: number, first?: number): [number, number][] {
  const out: [number, number][] = first === undefined ? [] : [[from, first]]
  for (let i = 0; i < rows.length; i++) {
    const [ms, at] = rows[i]
    if (ms >= now) break
    if (ms < from || (first !== undefined && ms === from)) continue
    if (!out.length && i > 0 && ms > from) {
      const [ms0, at0] = rows[i - 1]
      out.push([from, at0 + ((from - ms0) / (ms - ms0)) * (at - at0)])
    }
    out.push([ms, at])
  }
  out.push([now, y])
  return out
}

/**
 * Where a price stands in its year: the low and the high, and how far it is above the one
 * and below the other, in percent. The price now is one of the year's prices too, and can be
 * past either end (the day's reading was taken before it got there): that end is then the
 * price itself, and it is 0% from it.
 */
export function standing([low, high]: [number, number], now: number): { low: number; high: number; above: number; below: number } {
  const lo = Math.min(low, now)
  const hi = Math.max(high, now)
  return { low: lo, high: hi, above: (now / lo - 1) * 100, below: (1 - now / hi) * 100 }
}

/**
 * Whether a chart file's line (`ys`: its y in px, running downward) ends the way the change
 * beside it says: higher than it began for a gain (`up`), lower for a loss. The file and the
 * change are fetched apart and can be minutes out of step, so a few lines in a hundred end
 * the other way; those are not shown beside that change. A line whose ends are nearly level
 * says neither, and agrees with both.
 */
export function agrees(ys: number[], up: boolean): boolean {
  const height = Math.max(...ys) - Math.min(...ys)
  const rise = ys[0] - ys[ys.length - 1]
  return Math.abs(rise) < LEVEL * height || rise > 0 === up
}

/**
 * Whether a change (percent) is too small to hold a chart file's line to (`agrees`). The
 * files are redrawn about hourly, and a coin near 0% crosses it within the hour: on a quiet
 * day the line of one top coin in three ended the other way, and those rows had no line.
 * Under 1% either way the line is shown as it is, in the change's colour.
 */
export function slight(pct: number): boolean {
  return Math.abs(pct) < 1
}

/**
 * The price at each point of a chart file's line (`ys`: its y in px, running downward), or
 * null when it cannot be told. Two prices are known: the last point is the price `now`, and
 * the first is that with the span's change (`pct`, percent) undone. The file's scale is
 * taken to be even, so every other point lies on the straight line through those two. When
 * the two ends are nearly level a hair's difference in the file would swing the whole scale,
 * and there is no answer; nor is there if a price would come out at zero or less, or if the
 * line ends the other way from the change (the file is redrawn about hourly, and in a fast
 * hour it lags the change): its scale would run backward, the peak priced under the trough.
 */
export function prices(ys: number[], now: number, pct: number): number[] | null {
  if (ys.length < 2 || !(now > 0) || !(pct > -100) || !Number.isFinite(pct)) return null
  const first = ys[0]
  const last = ys[ys.length - 1]
  const height = Math.max(...ys) - Math.min(...ys)
  if (!height || Math.abs(first - last) < LEVEL * height) return null
  // (y runs downward: a line that ends higher than it began has first above last.)
  if (!((first - last) * pct > 0)) return null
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
