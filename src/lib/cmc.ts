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
 * A coin's price every two days over the past 52 weeks, oldest first: `[ms, dollars]`, 183
 * points from 364 days ago to today 00:00 UTC. 2 credits (one per 100 points). A year is as
 * far back as the plan goes.
 *
 * Every two days, not weekly: the chart marks its own high and low (flip-list.tsx), and a
 * week between readings can step over a peak by a tenth of the price. Not daily: that is 4
 * credits a coin, more than the plan has room for (lib/coins.ts, `getYear`).
 */
export async function fetchYear(id: number, init?: RequestInit): Promise<[number, number][]> {
  // An end and a count, no start: the points are then counted back from today, so the first
  // is a full 52 weeks ago. With a start date the first point came an interval after it.
  const end = new Date().toISOString().slice(0, 10)
  const d = await get<{ quotes: { timestamp: string; quote: { USD: { price: number } } }[] }>(
    `/v2/cryptocurrency/quotes/historical?id=${id}&time_end=${end}&interval=2d&count=183&convert=USD`,
    init,
  )
  return d.quotes.map((q) => [Date.parse(q.timestamp), q.quote.USD.price])
}
