# gripto

Top crypto coins by market cap, without stablecoins or tokenized gold. Data from the
CoinMarketCap API, cached for 5 minutes.

## Run

```sh
pnpm install
echo 'CMC_API_KEY=your-key' > .env.local
pnpm dev        # the page, http://localhost:3000
pnpm top        # the filtered list in the terminal, plus what was dropped and why
pnpm test
```

## Layout

- `src/lib/filter.ts` — which coins are dropped (CMC tags, then a symbol list)
- `src/lib/cmc.ts` — CoinMarketCap client, server-side only
- `src/lib/coins.ts` — the cached top 100, the coins search reaches beyond it (to rank 500), market total and per-coin year of prices
- `src/components/liquid-glass/` — vendored from liquidglass.onemorethink.dev (MIT), copied verbatim
