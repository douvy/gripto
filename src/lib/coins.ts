import { cacheLife } from 'next/cache'

import { fetchGlobal, fetchListings, fetchYear, type Global } from './cmc'
import { topCaps, type RankedCoin } from './filter'

export const MAX = 100

/**
 * The filtered top 100 (`coins`), and the coins after them in the same response (`rest`, about
 * 70, ranked on from 101: they are only found by search). Cached for 5 minutes: at most ~288
 * CMC credits a day.
 *
 * `remote`, not plain `use cache`: the page reads `searchParams`, so this runs per request, and
 * the plain directive keeps entries in each server instance's own memory. On serverless every
 * cold start and every extra instance would make its own CMC call. The remote cache is shared.
 */
export async function getTopCaps(): Promise<{ coins: RankedCoin[]; rest: RankedCoin[]; fetchedAt: string }> {
  'use cache: remote'
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 })
  // 200 unfiltered is the most one credit buys, and leaves well over 100 after the filter
  // (15 of the top 100 are dropped today).
  const all = topCaps(await fetchListings(200), 200)
  return { coins: all.slice(0, MAX), rest: all.slice(MAX), fetchedAt: new Date().toISOString() }
}

/**
 * CoinMarketCap's ranks 201 to 500, filtered: the far end of what search can find. 2 credits,
 * cached for 2 hours: 24 a day, about 750 a month. So these prices can be 2 hours old.
 * Fetched only when someone searches or opens a coin from here.
 */
async function getTail(): Promise<RankedCoin[]> {
  'use cache: remote'
  cacheLife({ stale: 7200, revalidate: 7200, expire: 14400 })
  return topCaps(await fetchListings(300, 201), 300)
}

/**
 * Every coin search can find (about 460), ranked from 1: the top 100, the rest of that
 * response, then the tail. If the tail cannot be fetched, search covers what the list call brought.
 */
export async function getAllCoins(): Promise<RankedCoin[]> {
  const top = await getTopCaps()
  const known = [...top.coins, ...top.rest]
  const tail = await getTail().catch((): RankedCoin[] => [])
  // The two responses are minutes apart: a coin that crossed rank 200 between them is in both.
  const seen = new Set(known.map((c) => c.id))
  const extra = tail.filter((c) => !seen.has(c.id))
  return [...known, ...extra.map((c, i) => ({ ...c, rank: known.length + i + 1 }))]
}

/**
 * The whole market's total cap and its 24h change, cached for 15 minutes: at most
 * ~96 CMC credits a day.
 *
 * 15 minutes, not the list's 5, because of the plan: 15,000 credits a month. The list takes up
 * to 288 a day; a second 5-minute call would make it 576 a day, about 17,900 in a 31-day
 * month. At 15 minutes the two come to 384 a day, about 11,900. A total shown as "$1.70T"
 * does not move in 15 minutes anyway.
 */
export async function getGlobal(): Promise<Global> {
  'use cache: remote'
  cacheLife({ stale: 900, revalidate: 900, expire: 3600 })
  return fetchGlobal()
}

/**
 * One coin's price over the past year, weekly, cached for 7 days: a credit per coin each time.
 * Fetched only when someone picks 1y on that coin's chart, so at worst (every findable coin's
 * year asked for, all the time) about 460 credits a week, 2,000 a month. With the list, the
 * total and the tail that is at most about 14,700 of the plan's 15,000. A year of weekly
 * points barely changes in a week; the route adds the price now.
 */
export async function getYear(id: number): Promise<[number, number][]> {
  'use cache: remote'
  cacheLife({ stale: 604800, revalidate: 604800, expire: 1209600 })
  return fetchYear(id)
}
