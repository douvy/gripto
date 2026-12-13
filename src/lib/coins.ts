import { cacheLife } from 'next/cache'

import { fetchGlobal, fetchListings, fetchYear, type Coin, type Global } from './cmc'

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
 * One coin's price over the past year, every two days, cached for 7 days: 2 credits per coin
 * each time. Fetched only when someone picks 1y on that coin's chart. The list, the total and
 * the tail use about 12,700 of the plan's 15,000 credits a month, which leaves room for about
 * 1,150 of these a month: some 265 different coins' years a week. Every findable coin's year
 * asked for every week (460 of them) would be about 4,000 a month and run the plan out, so
 * this is not made daily (4 credits), and is the first thing to cut back if the credits run
 * low. A year of points barely changes in a week; the route adds the price now.
 */
export async function getYear(id: number): Promise<[number, number][]> {
  'use cache: remote'
  cacheLife({ stale: 604800, revalidate: 604800, expire: 1209600 })
  return fetchYear(id)
}
