<h1 align="center">
  <img src="src/app/icon.svg" alt="" width="96">
  <br>Gripto
</h1>
<p align="center">
  Crypto prices with zero bloat.
  <br>
  <a href="https://gripto.io">gripto.io</a>
  ·
  <a href="#run">Run</a>
  ·
  <a href="#layout">Layout</a>
</p>

## About

The top 100 coins by market cap.
Search reaches rank 500.

- Switch every coin's change between 1 hour, 24 hours, 7 days and 1 year
- Sort by market cap, gainers or losers
- A small chart on each row for 24 hours, 7 days and 1 year
- Open a card for its chart and supply figures
- Drag one coin onto another to see its price at that market cap
- Hide the coins you don't want to see
- Pin any coin above the list, and drag the pinned coins into your order
- Press the capy to find the best performer on screen
- Come back later and each chart marks where you last looked, then draws what has happened since

No accounts, no ads. Data from CoinMarketCap, refreshed every 5 minutes.
What you last saw is kept in your browser and sent nowhere.

## Run

```sh
pnpm install
echo 'CMC_API_KEY=your-key' > .env.local
pnpm dev        # the page, http://localhost:3000
pnpm top        # the list in the terminal
pnpm test
```

## Layout

- `src/lib/cmc.ts` — CoinMarketCap client, server-side only
- `src/lib/coins.ts` — The cached top 100, the coins search reaches beyond it (to rank 500), market total and per-coin year of prices
- `src/lib/search.ts` — How typed text is matched to coins
- `src/lib/hidden.ts` — Hidden coins: storage, and the rule that takes their cards out before paint
- `src/lib/kept.ts` — Kept coins: the cookie that holds them, which cards go above the list, and the order of the rest
- `src/lib/chart.ts` — A chart's geometry: fitting a run of prices to a box, and its high and low
- `src/lib/seen.ts` — The prices a visitor last saw: storage, and where that look falls on a chart
- `src/app/coin-list.tsx` — The list and its cards, rendered on the server
- `src/app/flip-list.tsx` — What a card does in the browser: opening, drag to compare, hiding
- `src/app/spark.ts` — A coin's chart as points, fetched once for both charts
- `src/app/card-spark.ts` — The chart in an open card: drawing it, and reading it at a point
- `src/app/mini-spark.tsx` — The small chart on each row
- `src/components/liquid-glass/` — Vendored from liquidglass.onemorethink.dev (MIT), copied verbatim

## License

MIT. See [LICENSE](LICENSE).
