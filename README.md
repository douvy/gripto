<h1 align="center">
  <img src="src/app/icon.svg" alt="" width="96">
  <br>gripto
</h1>
<p align="center">
  crypto prices with zero bloat.
  <br>
  <a href="https://gripto.io">gripto.io</a>
  ·
  <a href="#run">run</a>
  ·
  <a href="#layout">layout</a>
</p>

## about

the top 100 coins by market cap, without stablecoins or tokenized gold.
search reaches rank 500.

- open a card for its chart and supply figures
- drag one coin onto another to see its price at that market cap
- hide the coins you don't want to see

no accounts, no ads. data from CoinMarketCap, refreshed every 5 minutes.

## run

```sh
pnpm install
echo 'CMC_API_KEY=your-key' > .env.local
pnpm dev        # the page, http://localhost:3000
pnpm top        # the filtered list in the terminal, plus what was dropped and why
pnpm test
```

## layout

- `src/lib/filter.ts` — which coins are dropped (CMC tags, then a symbol list)
- `src/lib/cmc.ts` — CoinMarketCap client, server-side only
- `src/lib/coins.ts` — the cached top 100, the coins search reaches beyond it (to rank 500), market total and per-coin year of prices
- `src/lib/search.ts` — how typed text is matched to coins
- `src/lib/hidden.ts` — hidden coins: storage, and the rule that takes their cards out before paint
- `src/app/coin-list.tsx` — the list and its cards, rendered on the server
- `src/app/flip-list.tsx` — everything a card does in the browser: opening, the chart, drag to compare, hiding
- `src/components/liquid-glass/` — vendored from liquidglass.onemorethink.dev (MIT), copied verbatim

## license

MIT. see [LICENSE](LICENSE).
