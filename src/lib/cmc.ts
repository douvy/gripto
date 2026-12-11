// CoinMarketCap client. Server-side only: the key must never reach the browser.

export type Coin = {
  id: number
  name: string
  symbol: string
  slug: string
  cmc_rank: number
  tags: string[]
  quote: {
    USD: {
      price: number
      market_cap: number
      percent_change_1h: number
      percent_change_24h: number
      percent_change_7d: number
    }
  }
}

const API = 'https://pro-api.coinmarketcap.com/v1'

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
  return get<Coin[]>(`/cryptocurrency/listings/latest?limit=${limit}&convert=USD`, init)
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
  }>('/global-metrics/quotes/latest?convert=USD', init)
  return {
    totalCap: d.quote.USD.total_market_cap,
    change24h: d.quote.USD.total_market_cap_yesterday_percentage_change,
  }
}
