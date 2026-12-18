import { cacheLife } from 'next/cache'

import { fetchGlobal, fetchLines, fetchListings, fetchYear, type Coin, type Global } from './cmc'

const MAX = 100

/**
 * CoinMarketCap's top 100 as it lists them, stablecoins and all (`coins`), and the next hundred
 * from the same response (`rest`: they are only found by search). Cached for 5 minutes: at most ~288
 * CMC credits a day.
 *
 * `remote`, not plain `use cache`: the page reads `searchParams`, so this runs per request, and
 * the plain directive keeps entries in each server instance's own memory. On serverless every
 * cold start and every extra instance would make its own CMC call. The remote cache is shared.
 */
export async function getTopCaps(): Promise<{ coins: Coin[]; rest: Coin[]; fetchedAt: string }> {
  'use cache: remote'
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 })
  // 200 is the most one credit buys.
  const all = await fetchListings(200)
  return { coins: all.slice(0, MAX), rest: all.slice(MAX), fetchedAt: new Date().toISOString() }
}

/**
 * When the list's prices were fetched from CoinMarketCap (`at`, ms) and how old that makes them
 * now (`age`, ms), both by the server's clock. Not cached itself: the age is as of this call.
 */
export async function getFetched(): Promise<{ at: number; age: number }> {
  const at = Date.parse((await getTopCaps()).fetchedAt)
  return { at, age: Date.now() - at }
}

/**
 * CoinMarketCap's ranks 201 to 500: the far end of what search can find. 2 credits,
 * cached for 2 hours: 24 a day, about 750 a month. So these prices can be 2 hours old.
 * Fetched only when someone searches or opens a coin from here.
 */
async function getTail(): Promise<Coin[]> {
  'use cache: remote'
  cacheLife({ stale: 7200, revalidate: 7200, expire: 14400 })
  return fetchListings(300, 201)
}

/**
 * Every coin search can find (500), in order of market cap: the top 100, the rest of that
 * response, then the tail. If the tail cannot be fetched, search covers what the list call brought.
 */
export async function getAllCoins(): Promise<Coin[]> {
  const top = await getTopCaps()
  const known = [...top.coins, ...top.rest]
  const tail = await getTail().catch((): Coin[] => [])
  // The two responses are minutes apart: a coin that crossed rank 200 between them is in both.
  const seen = new Set(known.map((c) => c.id))
  const extra = tail.filter((c) => !seen.has(c.id))
  return [...known, ...extra]
}

/**
 * The whole market's total cap and its 24h change, cached for 15 minutes: at most
 * ~96 CMC credits a day.
 *
 * 15 minutes, not the list's 5: a total shown as "$1.70T" does not move in 15 minutes. (This
 * was once put down to the plan, read as 15,000 credits a month. It is 150,000, and 300
 * requests a minute: CoinMarketCap's /v1/key/info says so, at no cost.)
 */
export async function getGlobal(): Promise<Global> {
  'use cache: remote'
  cacheLife({ stale: 900, revalidate: 900, expire: 3600 })
  return fetchGlobal()
}

/**
 * The spans the charts draw from real prices (`getLines`), by the name the chart files had:
 * how far apart the readings are, how many of them, and how long they are kept (seconds).
 * A day in 25 hourly readings, a week in 85 two-hourly, a month in 61 half-daily: each one
 * more than the span holds, so the span's beginning always falls between two of them.
 */
export const LINES = {
  '1d': { interval: '1h', count: 25, keep: 3600 },
  '7d': { interval: '2h', count: 85, keep: 7200 },
  '30d': { interval: '12h', count: 61, keep: 43200 },
} as const

/**
 * The listed hundred's prices over a span, each coin's readings oldest first, by coin id.
 * For the small chart on every row and the open card's (app/spark.ts): the chart files they
 * were drawn from ran an hour behind, and in a fast hour a line ended the other way from
 * the change beside it.
 *
 * One call for all hundred, kept for as long as the readings are apart (half a day for a
 * month's: half that would double its cost for a line that would not look different). At
 * most, a day's is 25 credits 24 times a day, a week's 85 credits 12 times, a month's 61
 * twice: about 52,000 credits a month if every span were asked for around the clock. The
 * cost does not grow with visitors or with the coins they open, and the route takes
 * nothing but the span, so it cannot be made to.
 */
export async function getLines(span: keyof typeof LINES): Promise<Record<number, [number, number][]>> {
  'use cache: remote'
  const { interval, count, keep } = LINES[span]
  cacheLife({ stale: keep, revalidate: keep, expire: keep * 1.5 })
  const { coins } = await getTopCaps()
  return fetchLines(coins.map((c) => c.id), interval, count)
}

/**
 * One coin's price over the past year, daily, cached for a day: 4 credits per coin each
 * time. Fetched when someone picks 1y on that coin's chart, when its row comes near the
 * screen with the header on 1Y, and for the whole list at once when that is sorted by its
 * year (coin-list.tsx). A day, not longer: the route adds the price now after the last
 * reading, and with a week between them the chart's last week was one straight line.
 * Every findable coin's year asked for every day (460 of them) would be about 55,000 credits
 * a month, beside the 12,700 the list, the total and the tail use, of the plan's 150,000.
 */
export async function getYear(id: number): Promise<[number, number][]> {
  'use cache: remote'
  cacheLife({ stale: 86400, revalidate: 86400, expire: 172800 })
  return fetchYear(id)
}
