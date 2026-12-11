import { cacheLife } from 'next/cache'

import { fetchListings } from './cmc'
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
