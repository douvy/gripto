import { getAllCoins, getTopCaps } from '@/lib/coins'
import { listedName } from '@/lib/format'
import type { Hit } from '@/lib/search'

/**
 * Every coin search can find (about 460: the top 100 and on to CoinMarketCap's rank 500), with
 * what a result shows. The search box fetches this once, when it is first opened, and matches
 * in the browser: typing costs no request, and no CMC credits (the lists are cached).
 * A tab out of sight reads one coin's price from it too (tab-title.tsx).
 */
export async function GET() {
  try {
    // The list's own cached answer (no further request), for when its prices were fetched.
    const [{ fetchedAt }, all] = await Promise.all([getTopCaps(), getAllCoins()])
    const coins: Hit[] = all.map((c) => ({
      id: c.id,
      name: listedName(c.name),
      symbol: c.symbol,
      rank: c.cmc_rank,
      price: c.quote.USD.price,
      change: c.quote.USD.percent_change_24h,
    }))
    // `X-Fetched-At`: a tab that shows a price (tab-title.tsx) will not show an old one.
    return Response.json(coins, { headers: { 'Cache-Control': 'public, max-age=60', 'X-Fetched-At': fetchedAt } })
  } catch (e) {
    // Said in the log: a 502 on its own does not say what CoinMarketCap answered (cmc.ts
    // puts its status and words in the error), and that is the first thing asked of one.
    console.error('/api/coins', e)
    return new Response(null, { status: 502 })
  }
}
