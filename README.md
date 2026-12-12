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

- Open a card for its chart and supply figures
- Drag one coin onto another to see its price at that market cap
- Hide the coins you don't want to see
- Keep a coin from outside the top 100 above the list, and drag the kept coins into your order

No accounts, no ads. Data from CoinMarketCap, refreshed every 5 minutes.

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
- `src/lib/kept.ts` — Kept coins: the cookie that holds them, and which cards go above the list
- `src/app/coin-list.tsx` — The list and its cards, rendered on the server
- `src/app/flip-list.tsx` — Everything a card does in the browser: opening, the chart, drag to compare, hiding
- `src/components/liquid-glass/` — Vendored from liquidglass.onemorethink.dev (MIT), copied verbatim

## License

MIT. See [LICENSE](LICENSE).
