// CoinMarketCap client. Server-side only: the key must never reach the browser.

export type Coin = {
  id: number
  name: string
  symbol: string
  slug: string
  cmc_rank: number
  tags: string[]
  circulating_supply: number
  /** Null where CoinMarketCap has no figure. */
  total_supply: number | null
  /** Null where there is no cap, or none is known: `infinite_supply` says which. */
  max_supply: number | null
  infinite_supply: boolean
  quote: {
    USD: {
      price: number
      market_cap: number
      fully_diluted_market_cap: number
      volume_24h: number
      /** The changes are null for a coin listed for less than the period. */
      percent_change_1h: number | null
      percent_change_24h: number | null
      percent_change_7d: number | null
      percent_change_30d: number | null
      /** When CoinMarketCap last updated this quote, ISO 8601. */
      last_updated: string
    }
  }
}

const API = 'https://pro-api.coinmarketcap.com'

/** One GET to the API, with the key. Returns the response's `data`. */
async function get<T>(path: string, init?: RequestInit): Promise<T> {
  const key = process.env.CMC_API_KEY
  if (!key) throw new Error('CMC_API_KEY is not set (put it in .env.local)')
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'X-CMC_PRO_API_KEY': key, Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`CMC ${res.status}: ${await res.text()}`)
  const body = (await res.json()) as { data: T }
  return body.data
}

/** `limit` coins by market cap from rank `start` (1 = the largest). 1 credit per 200 coins. */
export function fetchListings(limit = 200, start = 1, init?: RequestInit): Promise<Coin[]> {
  return get<Coin[]>(`/v1/cryptocurrency/listings/latest?start=${start}&limit=${limit}&convert=USD`, init)
}

/** The whole market: every coin CoinMarketCap tracks, stablecoins included. */
export type Global = {
  /** Total market cap, in dollars. */
  totalCap: number
  /** Its change against 24 hours ago, in percent. */
  change24h: number
}

/** Total market cap and its 24h change. 1 credit. */
export async function fetchGlobal(init?: RequestInit): Promise<Global> {
  const d = await get<{
    quote: { USD: { total_market_cap: number; total_market_cap_yesterday_percentage_change: number } }
  }>('/v1/global-metrics/quotes/latest?convert=USD', init)
  return {
    totalCap: d.quote.USD.total_market_cap,
    change24h: d.quote.USD.total_market_cap_yesterday_percentage_change,
  }
}

/**
 * Several coins' prices at an even `interval` ("1h", "2h", "12h"), `count` readings each,
 * oldest first: `[ms, dollars]` by coin id. 1 credit per 100 readings, over all the coins.
 * A coin with no readings (too new) is left out.
 *
 * The readings are counted back from `time_end`, which is put ten minutes back and on a
 * five-minute mark: CoinMarketCap keeps a price every five minutes and the newest is not
 * to be had at once. Asked without an end, the last reading was a whole interval old.
 * Dollars to eight figures: the charts need no more, and the route's answer is half the size.
 */
export async function fetchLines(ids: number[], interval: string, count: number, init?: RequestInit): Promise<Record<number, [number, number][]>> {
  const FIVE = 5 * 60_000
  const end = new Date(Math.floor((Date.now() - 2 * FIVE) / FIVE) * FIVE).toISOString()
  type Quotes = { quotes: { timestamp: string; quote: { USD: { price: number } } }[] }
  const d = await get<Record<string, Quotes> | Quotes>(
    `/v2/cryptocurrency/quotes/historical?id=${ids.join(',')}&time_end=${end}&interval=${interval}&count=${count}&convert=USD`,
    init,
  )
  // (Asked for one coin, the answer is that coin's alone, not keyed by id.)
  const byId: Record<string, Quotes> = ids.length === 1 && 'quotes' in d ? { [ids[0]]: d as Quotes } : (d as Record<string, Quotes>)
  const out: Record<number, [number, number][]> = {}
  for (const id of ids) {
    const rows = (byId[id]?.quotes ?? [])
      .map((q): [number, number] => [Date.parse(q.timestamp), Number(q.quote.USD.price.toPrecision(8))])
      .filter(([ms, usd]) => Number.isFinite(ms) && usd > 0)
    if (rows.length > 1) out[id] = rows
  }
  return out
}

/**
 * A coin's price every day over the past year, oldest first: `[ms, dollars]`, 365 points
 * from 364 days ago to today 00:00 UTC. 4 credits (one per 100 points). A year is as far
 * back as the plan goes.
 *
 * Daily: the chart marks its own high and low (flip-list.tsx), and a week between readings
 * stepped over a peak by a tenth of the price; two days still can.
 */
export async function fetchYear(id: number, init?: RequestInit): Promise<[number, number][]> {
  // An end and a count, no start: the points are then counted back from today, so the first
  // is 364 days ago. With a start date the first point came an interval after it.
  const end = new Date().toISOString().slice(0, 10)
  const d = await get<{ quotes: { timestamp: string; quote: { USD: { price: number } } }[] }>(
    `/v2/cryptocurrency/quotes/historical?id=${id}&time_end=${end}&interval=1d&count=365&convert=USD`,
    init,
  )
  return d.quotes.map((q) => [Date.parse(q.timestamp), q.quote.USD.price])
}
