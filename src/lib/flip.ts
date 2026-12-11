/** What a coin would cost if it had another coin's market cap: supply stays, cap changes. */
export function flipPrice(price: number, cap: number, targetCap: number): number {
  return cap > 0 ? price * (targetCap / cap) : price
}

/** The ratio between the two caps, for the label: 2.32×, 12.0×, 0.43×, 120×, 0.004×. */
export function multiple(cap: number, targetCap: number): string {
  const m = cap > 0 ? targetCap / cap : 1
  // Under a hundredth, two decimals would read 0.00×: one figure that counts is kept instead.
  if (m > 0 && m < 0.005) return `${m.toPrecision(1)}×`
  return `${m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(1) : m.toFixed(2)}×`
}

// CoinMarketCap tags of a coin whose price is tied to something else (a dollar, an ounce of
// gold). Exact: "stablecoin-protocol" is on governance tokens, which float.
const PEGGED = new Set(['stablecoin', 'tokenized-gold'])

/**
 * Whether a coin's price is pegged. At another coin's market cap such a coin would cost the
 * same and there would be more or less of it: the drag changes its cap, not its price.
 */
export function pegged(tags: string[]): boolean {
  return tags.some((t) => PEGGED.has(t))
}
