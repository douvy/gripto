import { getAllCoins, getYear } from '@/lib/coins'

/**
 * A coin's price over the past year, for the chart in an open row: `[[ms, dollars], ...]`,
 * oldest first, ending with the price now.
 *
 * Only for coins search can find (the list, and on to rank 500). Each coin's year costs a CMC
 * credit to fetch, so any other id (anyone can type one into the address) gets a 404 and
 * costs nothing.
 */
export async function GET(_req: Request, ctx: RouteContext<'/api/history/[id]'>) {
  const id = Number((await ctx.params).id)
  try {
    const coin = (await getAllCoins()).find((c) => c.id === id)
    if (!coin) return new Response(null, { status: 404 })
    // The year is kept for days; the last point is the list's own price, as of when it was read.
    return Response.json([...(await getYear(id)), [Date.parse(coin.quote.USD.last_updated), coin.quote.USD.price]])
  } catch (e) {
    // Said in the log, as in /api/coins: the 502 alone does not say why.
    console.error(`/api/history/${id}`, e)
    return new Response(null, { status: 502 })
  }
}
