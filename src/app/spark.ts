import { latest, standing, yearAgo, yearEnds } from '@/lib/chart'

// A coin's chart as points, for both charts that draw it: the small one on a shut row
// (mini-spark.tsx) and the open card's (card-spark.ts). Fetched once and kept, so a row that
// has shown its small chart opens with the card's already here.

// Where a day's, a week's and a month's come from: this site's own route (api/lines), the
// listed hundred's real prices over the span in one answer. How long each span is (ms):
const DAY = 864e5
const SPAN_MS: Record<string, number> = { '1d': DAY, '7d': 7 * DAY, '30d': 30 * DAY }
// Each span's answer, by span: every listed coin's points by its id. Asked for again once it
// is half an hour old (`until`, ms), or a minute after it failed: not at once, or with the
// route down every row on the page would ask in its turn.
const FRESH = 30 * 60e3
const RETRY = 60e3
const lines = new Map<string, { until: number; got: Promise<Record<string, [number, number][]>> }>()
// Which points are prices and times (x in ms, y minus dollars): a span's from the route,
// and a year's. A file's are only a shape. By the array itself, so it cannot go stale.
const real = new WeakSet<[number, number][]>()

// Where they came from before, and still do for a coin that is not in the list (found by
// search) or when the route does not answer. CoinMarketCap publishes each coin's sparkline
// as an SVG file of short straight lines (the same host family as the logos; any origin may
// read it; 2781 is its id for the dollar). Only the points are taken from it. A file is a
// shape with no prices on it, redrawn about hourly and an hour behind: in a fast hour it
// ends the other way from the change beside it, and a row then went without a line. The
// address is not part of their API and could change: then the slot stays empty.
const SPARK = 'https://s3.coinmarketcap.com/generated/sparklines/web'
// Each file asked for, and each year, by span and coin id. Kept for the page's life.
const sparks = new Map<string, Promise<[number, number][]>>()

// What each coin cost a year ago, by id, for the change over a year (the list has no such
// figure). Only for a coin whose points do go back a year (lib/chart.ts, `yearAgo`).
const yearsAgo = new Map<string, number>()
// The lowest and the highest each coin has cost over its year, by id (lib/chart.ts, `yearEnds`).
const yearsEnds = new Map<string, [number, number]>()

/** A coin's price over the past year from this site's own route, as points like the files'. */
const yearPoints = (id: string): Promise<[number, number][]> =>
  fetch(`/api/history/${id}`)
    .then((r) => (r.ok ? (r.json() as Promise<[number, number][]>) : Promise.reject(new Error(String(r.status)))))
    .then((rows) => {
      if (rows.length < 2) throw new Error('no points')
      const ago = yearAgo(rows)
      if (ago) yearsAgo.set(id, ago)
      const ends = yearEnds(rows)
      if (ends) yearsEnds.set(id, ends)
      const pts = rows.map(([ms, usd]): [number, number] => [ms, -usd]) // y runs downward, as in the files
      real.add(pts)
      return pts
    })

/** Every listed coin's prices over a span from this site's own route, as points like the files'. */
function linesOf(span: string): Promise<Record<string, [number, number][]>> {
  const had = lines.get(span)
  if (had && Date.now() < had.until) return had.got
  const got = fetch(`/api/lines/${span}`)
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, [number, number][]>>) : Promise.reject(new Error(String(r.status)))))
    .then((all) => {
      const out: Record<string, [number, number][]> = {}
      for (const [id, rows] of Object.entries(all)) {
        const pts = rows.map(([ms, usd]): [number, number] => [ms, -usd])
        real.add(pts)
        out[id] = pts
      }
      return out
    })
  const kept = { until: Date.now() + FRESH, got }
  lines.set(span, kept)
  got.catch(() => (kept.until = Date.now() + RETRY))
  return got
}

/** Whether a chart's points are prices and times (`sparkPoints`), not a file's shape. */
export function priced(pts: [number, number][]): boolean {
  return real.has(pts)
}

/**
 * A span's points as they are to be drawn now: real prices cut to the span, begun at `ago`
 * (the price the span began at: the price now with the span's change undone; null where
 * the list has no change for it) and ended at `price`, the one the row shows (lib/chart.ts,
 * `latest`). So the line's two ends are the change's own. A file's, and a year's, as they are.
 */
export function lineNow(file: string, pts: [number, number][], price: number, ago: number | null): [number, number][] {
  const span = SPAN_MS[file]
  if (!span || !real.has(pts) || !(price > 0)) return pts
  const now = Date.now()
  const line = latest(pts, now - span, now, -price, ago !== null && ago > 0 ? -ago : undefined)
  // (Readings all older than the span, on a page left open that long: drawn as they came.)
  return line.length > 1 ? line : pts
}

/**
 * A row's change over the past year, percent: its price now (`data-price`, which React keeps
 * to the list's latest) against a year ago. Null until that coin's year has been fetched
 * (`sparkPoints('1y', id)`), and for a coin not yet a year old.
 */
export function yearChange(li: HTMLElement): number | null {
  const ago = yearsAgo.get(li.dataset.id ?? '')
  const now = Number(li.dataset.price)
  return ago && now > 0 ? (now / ago - 1) * 100 : null
}

/**
 * Where a row's price now stands in its year: the year's low and high, and how far the price
 * is above the one and below the other, in percent (lib/chart.ts, `standing`). Null until
 * that coin's year has been fetched (`sparkPoints('1y', id)`).
 */
export function yearStanding(li: HTMLElement) {
  const ends = yearsEnds.get(li.dataset.id ?? '')
  const now = Number(li.dataset.price)
  return ends && now > 0 ? standing(ends, now) : null
}

/**
 * The points of a coin's chart for a span, y running downward. Kept, and shared with the
 * small chart on each shut row (mini-spark.tsx): a row that has shown its own opens with
 * its chart already here. A day's, a week's and a month's are real prices where the route
 * has the coin (`priced`; drawn through `lineNow`), and the coin's file where it has not.
 */
export function sparkPoints(file: string, id: string): Promise<[number, number][]> {
  if (file in SPAN_MS)
    return linesOf(file).then(
      (all) => all[id] ?? filePoints(file, id),
      () => filePoints(file, id),
    )
  return filePoints(file, id)
}

/** A coin's year, or its chart file for a shorter span: asked for once and kept. */
function filePoints(file: string, id: string): Promise<[number, number][]> {
  const key = `${file}/${id}`
  let got = sparks.get(key)
  if (!got) {
    // A year's are kept like the files': left out of the map, a coin's year was asked for
    // again each time its chart was shown (the row's small one, then the card's, then every
    // press of 1Y).
    got =
      file === '1y'
        ? yearPoints(id)
        : fetch(`${SPARK}/${file}/2781/${id}.svg`)
            .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
            .then((svg) => {
              const pts: [number, number][] = []
              for (const [line] of svg.matchAll(/<line\b[^>]*>/g)) {
                const at = (name: string) => Number(line.match(new RegExp(`\\b${name}="([^"]+)"`))?.[1])
                if (!pts.length) pts.push([at('x1'), at('y1')])
                pts.push([at('x2'), at('y2')])
              }
              if (pts.length < 2 || pts.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) throw new Error('no points')
              return pts
            })
    sparks.set(key, got)
    got.catch(() => sparks.delete(key)) // a failure is not kept: the next opening tries again
  }
  return got
}
