// Prints the top N coins by market cap.
//   pnpm top        # top 100
//   pnpm top 25
import { fetchListings } from '../src/lib/cmc.ts'

const n = Number(process.argv[2] ?? 100)
const usd = (v: number) => `$${(v / 1e9).toFixed(2)}B`
for (const c of await fetchListings(n)) {
  console.log(`${String(c.cmc_rank).padStart(3)}  ${c.symbol.padEnd(8)} ${usd(c.quote.USD.market_cap).padStart(12)}`)
}
