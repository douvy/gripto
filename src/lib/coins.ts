import { cacheLife } from 'next/cache'

import { fetchListings } from './cmc'
import { topCaps, type RankedCoin } from './filter'

export const MAX = 50

/** Filtered top 50, cached for 5 minutes: at most ~288 CMC credits a day. */
export async function getTopCaps(): Promise<{ coins: RankedCoin[]; fetchedAt: string }> {
  'use cache'
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 })
  // 100 unfiltered leaves 80+ after the filter (15 of the top 100 are dropped today). 1 credit.
  const coins = topCaps(await fetchListings(100), MAX)
  return { coins, fetchedAt: new Date().toISOString() }
}
