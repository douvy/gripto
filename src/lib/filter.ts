import type { Coin } from './cmc'

// CMC tag slugs that mark a coin as a claim on another asset rather than its own thing.
// Exact match only: "stablecoin-protocol" (XPL, TEL) and "liquid-staking-derivatives" (LDO, JTO)
// are on governance tokens, which stay. Every real stablecoin carries the bare "stablecoin" tag.
// The tokenized-* tags below gold are stocks, funds and bonds: none is in the top 100, but
// search reaches rank 500, where there are dozens.
const EXCLUDED_TAGS = new Set(['stablecoin', 'tokenized-gold', 'tokenized-commodities', 'tokenized-stock', 'tokenized-etfs', 'tokenized-treasury-bonds', 'tokenized-assets'])

// Wrapped and liquid-staking tokens: CMC's listings endpoint leaves them out today, so this
// list only matters if that changes or a coin is untagged. Symbols, uppercase.
const EXCLUDED_SYMBOLS = new Set([
  'USDT', 'USDC', 'DAI', 'USDS', 'USDE', 'FDUSD', 'PYUSD', 'USD1', 'TUSD', 'USDD',
  'WBTC', 'WETH', 'CBBTC', 'WBETH', 'STETH', 'WSTETH', 'WEETH', 'RETH',
  'PAXG', 'XAUT',
  // Dollar coins CoinMarketCap has not tagged.
  'USX', 'EUSX', 'EUSD',
])

/** Why a coin is dropped, or null if it stays. The reason is printed by scripts/top.ts. */
export function exclusionReason(coin: Coin): string | null {
  const tag = coin.tags.find((t) => EXCLUDED_TAGS.has(t))
  if (tag) return `tag:${tag}`
  if (EXCLUDED_SYMBOLS.has(coin.symbol.toUpperCase())) return 'symbol'
  return null
}

export type RankedCoin = Coin & { rank: number }

/** Top `n` coins by market cap after filtering, re-ranked from 1. */
export function topCaps(coins: Coin[], n: number): RankedCoin[] {
  return coins
    .filter((c) => exclusionReason(c) === null)
    .sort((a, b) => b.quote.USD.market_cap - a.quote.USD.market_cap)
    .slice(0, n)
    .map((c, i) => ({ ...c, rank: i + 1 }))
}
