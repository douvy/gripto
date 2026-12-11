// Prints the filtered top N, then what was dropped and why, then tags seen on kept coins
// (to spot tags the filter should also exclude).
//   pnpm top        # top 100
//   pnpm top 25
import { fetchListings } from '../src/lib/cmc.ts'
import { exclusionReason, topCaps } from '../src/lib/filter.ts'

const n = Number(process.argv[2] ?? 100)
const coins = await fetchListings(200)
const kept = topCaps(coins, n)

const usd = (v: number) => `$${(v / 1e9).toFixed(2)}B`
for (const c of kept) {
  console.log(`${String(c.rank).padStart(3)}  ${c.symbol.padEnd(8)} ${usd(c.quote.USD.market_cap).padStart(12)}  cmc#${c.cmc_rank}`)
}

console.log('\ndropped:')
for (const c of coins) {
  const why = exclusionReason(c)
  if (why) console.log(`  cmc#${String(c.cmc_rank).padEnd(4)} ${c.symbol.padEnd(8)} ${why}`)
}

const counts = new Map<string, number>()
for (const c of kept) for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1)
const suspects = [...counts].filter(([t]) => /^stablecoin$|wrap|tokenized|peg|bridged|synthetic/.test(t))
console.log('\nsuspect tags on kept coins:', suspects.length ? suspects : 'none')
