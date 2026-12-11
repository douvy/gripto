import { getTopCaps, getYear } from '@/lib/coins'

/**
 * A coin's price over the past year, for the chart in an open row: `[[ms, dollars], ...]`,
 * oldest first, ending with the price now.
 *
 * Only for coins in the list. Each coin's year costs a CMC credit to fetch, so an id from
 * outside it (anyone can type one into the address) gets a 404 and costs nothing.
 */
export async function GET(_req: Request, ctx: RouteContext<'/api/history/[id]'>) {
  const id = Number((await ctx.params).id)
  const { coins, fetchedAt } = await getTopCaps()
  const coin = coins.find((c) => c.id === id)
  if (!coin) return new Response(null, { status: 404 })
  try {
    // The year is kept for days; the last point is the list's price, minutes old.
    return Response.json([...(await getYear(id)), [Date.parse(fetchedAt), coin.quote.USD.price]])
  } catch {
    return new Response(null, { status: 502 })
  }
}
