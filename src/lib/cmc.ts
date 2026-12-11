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

const URL = 'https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest'

/** Top `limit` coins by market cap, unfiltered. 1 credit per 200 coins. */
export async function fetchListings(limit = 200, init?: RequestInit): Promise<Coin[]> {
  const key = process.env.CMC_API_KEY
  if (!key) throw new Error('CMC_API_KEY is not set (put it in .env.local)')
  const res = await fetch(`${URL}?limit=${limit}&convert=USD`, {
    ...init,
    headers: { 'X-CMC_PRO_API_KEY': key, Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`CMC ${res.status}: ${await res.text()}`)
  const body = (await res.json()) as { data: Coin[] }
  return body.data
}
