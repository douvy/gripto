import { getAllCoins } from '@/lib/coins'
import { listedName } from '@/lib/format'
import type { Hit } from '@/lib/search'

/**
 * Every coin search can find (about 460: the top 100 and on to CoinMarketCap's rank 500), with
 * what a result shows. The search box fetches this once, when it is first opened, and matches
 * in the browser: typing costs no request, and no CMC credits (the lists are cached).
 */
export async function GET() {
  try {
    const coins: Hit[] = (await getAllCoins()).map((c) => ({
      id: c.id,
      name: listedName(c.name),
      symbol: c.symbol,
      rank: c.cmc_rank,
      price: c.quote.USD.price,
      change: c.quote.USD.percent_change_24h,
    }))
    return Response.json(coins, { headers: { 'Cache-Control': 'public, max-age=60' } })
  } catch {
    return new Response(null, { status: 502 })
  }
}
