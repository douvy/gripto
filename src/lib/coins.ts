import { cacheLife } from 'next/cache'

import { fetchGlobal, fetchListings, fetchYear, type Global } from './cmc'
import { topCaps, type RankedCoin } from './filter'

export const MAX = 100

/**
 * Filtered top 100, cached for 5 minutes: at most ~288 CMC credits a day.
 *
 * `remote`, not plain `use cache`: the page reads `searchParams`, so this runs per request, and
 * the plain directive keeps entries in each server instance's own memory. On serverless every
 * cold start and every extra instance would make its own CMC call. The remote cache is shared.
 */
export async function getTopCaps(): Promise<{ coins: RankedCoin[]; fetchedAt: string }> {
  'use cache: remote'
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 })
  // 200 unfiltered is the most one credit buys, and leaves well over 100 after the filter
  // (15 of the top 100 are dropped today).
  const coins = topCaps(await fetchListings(200), MAX)
  return { coins, fetchedAt: new Date().toISOString() }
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
 * One coin's price over the past year, weekly, cached for 3 days: a credit per coin each time.
 * Fetched only when someone picks 1y on that coin's chart, so at worst (every coin's year
 * asked for, all the time) 100 credits per 3 days, about 1,000 a month on top of the 11,900.
 * A year of weekly points does not change in 3 days; the route adds the price now.
 */
export async function getYear(id: number): Promise<[number, number][]> {
  'use cache: remote'
  cacheLife({ stale: 259200, revalidate: 259200, expire: 604800 })
  return fetchYear(id)
}
