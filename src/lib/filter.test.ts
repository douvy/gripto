import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Coin } from './cmc.ts'
import { exclusionReason, topCaps } from './filter.ts'

function coin(symbol: string, cap: number, tags: string[] = []): Coin {
  return {
    id: cap,
    name: symbol,
    symbol,
    slug: symbol.toLowerCase(),
    cmc_rank: 0,
    tags,
    circulating_supply: cap,
    total_supply: cap,
    max_supply: null,
    infinite_supply: false,
    quote: { USD: { price: 1, market_cap: cap, fully_diluted_market_cap: cap, volume_24h: 0, percent_change_1h: 0, percent_change_24h: 0, percent_change_7d: 0, percent_change_30d: 0, last_updated: '2026-01-01T00:00:00.000Z' } },
  }
}

test('drops stablecoins and tokenized gold by tag', () => {
  assert.equal(exclusionReason(coin('XYZ', 1, ['stablecoin', 'usd-stablecoin'])), 'tag:stablecoin')
  assert.equal(exclusionReason(coin('XYZ', 1, ['tokenized-gold'])), 'tag:tokenized-gold')
})

// Regression: substring matching dropped XPL, TEL, LDO and JTO on the first live run.
test('keeps governance tokens of stablecoin and staking protocols', () => {
  assert.equal(exclusionReason(coin('XPL', 1, ['stablecoin-protocol'])), null)
  assert.equal(exclusionReason(coin('LDO', 1, ['liquid-staking-derivatives'])), null)
})

test('drops untagged coins on the symbol list, any case', () => {
  assert.equal(exclusionReason(coin('USDT', 1)), 'symbol')
  assert.equal(exclusionReason(coin('stETH', 1)), 'symbol')
})

test('keeps exchange tokens and memecoins', () => {
  assert.equal(exclusionReason(coin('BNB', 1, ['exchange-based-tokens'])), null)
  assert.equal(exclusionReason(coin('DOGE', 1, ['memes'])), null)
})

test('re-ranks from 1 by market cap and caps at n', () => {
  const out = topCaps([coin('ETH', 50), coin('USDT', 80, ['stablecoin']), coin('BTC', 100), coin('SOL', 20)], 2)
  assert.deepEqual(out.map((c) => [c.rank, c.symbol]), [[1, 'BTC'], [2, 'ETH']])
})

// Search reaches rank 500, where these turn up; none is in the top 100.
test('drops tokenized stocks, funds and bonds, and untagged dollar coins', () => {
  assert.equal(exclusionReason(coin('NVDAX', 1, ['tokenized-stock', 'tokenized-assets'])), 'tag:tokenized-stock')
  assert.equal(exclusionReason(coin('USDon', 1, ['tokenized-assets'])), 'tag:tokenized-assets')
  assert.equal(exclusionReason(coin('IVVon', 1, ['tokenized-assets', 'tokenized-etfs'])), 'tag:tokenized-assets')
  assert.equal(exclusionReason(coin('USX', 1)), 'symbol')
})
