import { getLines, LINES } from '@/lib/coins'

/**
 * The listed coins' prices over a span (`1d`, `7d`, `30d`), for the charts: each coin's
 * readings by its id, `{ "1": [[ms, dollars], ...], ... }`, oldest first. The newest is some
 * minutes old; the page ends each line with the price it shows (app/spark.ts).
 *
 * Only those three spans: anything else gets a 404 and costs nothing.
 */
export async function GET(_req: Request, ctx: RouteContext<'/api/lines/[span]'>) {
  const { span } = await ctx.params
  if (!Object.hasOwn(LINES, span)) return new Response(null, { status: 404 })
  try {
    return Response.json(await getLines(span as keyof typeof LINES))
  } catch (e) {
    // Said in the log, as in /api/coins: the 502 alone does not say why.
    console.error(`/api/lines/${span}`, e)
    return new Response(null, { status: 502 })
  }
}
