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
      percent_change_1h: number
      percent_change_24h: number
      percent_change_7d: number
      percent_change_30d: number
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

/** Top `limit` coins by market cap, unfiltered. 1 credit per 200 coins. */
export function fetchListings(limit = 200, init?: RequestInit): Promise<Coin[]> {
  return get<Coin[]>(`/v1/cryptocurrency/listings/latest?limit=${limit}&convert=USD`, init)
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
 * A coin's price at the end of each of the past 52 weeks, oldest first: `[ms, dollars]`.
 * 1 credit (one per 100 points). A year is as far back as the plan goes.
 */
export async function fetchYear(id: number, init?: RequestInit): Promise<[number, number][]> {
  const day = 86_400_000
  // Whole days, so the address is the same all day. One day short of a year: the plan refuses
  // a start even a moment older than 12 months.
  const end = Math.floor(Date.now() / day) * day
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  const d = await get<{ quotes: { timestamp: string; quote: { USD: { price: number } } }[] }>(
    `/v2/cryptocurrency/quotes/historical?id=${id}&time_start=${iso(end - 364 * day)}&time_end=${iso(end)}&interval=7d&count=60&convert=USD`,
    init,
  )
  return d.quotes.map((q) => [Date.parse(q.timestamp), q.quote.USD.price])
}
