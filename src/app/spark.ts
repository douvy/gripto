import { standing, yearAgo, yearEnds } from '@/lib/chart'

// A coin's chart as points, for both charts that draw it: the small one on a shut row
// (mini-spark.tsx) and the open card's (card-spark.ts). Fetched once each and kept for the
// page's life, so a row that has shown its small chart opens with the card's already here.

// Where a day's and a week's come from. CoinMarketCap publishes each coin's sparkline as an
// SVG file of short straight lines (the same host family as the logos; any origin may read
// it; 2781 is its id for the dollar). Only the points are taken from it: the charts are
// drawn by the page, so their colour and their motion are its own. The address is not part
// of their API and could change: then the slot stays empty.
const SPARK = 'https://s3.coinmarketcap.com/generated/sparklines/web'
// Each chart asked for, by file and coin id.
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
      return rows.map(([ms, usd]): [number, number] => [ms, -usd]) // y runs downward, as in the files
    })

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
 * The points of a coin's chart for a span, y running downward. Kept for the page's life, and
 * shared with the small chart on each shut row (mini-spark.tsx): a row that has shown its
 * own opens with its chart already here.
 */
export function sparkPoints(file: string, id: string): Promise<[number, number][]> {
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
