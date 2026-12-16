import assert from 'node:assert/strict'
import { test } from 'node:test'

import { amount, away, brief, cap, displayName, listedName, moved, percent, price, rising, rolled, stale, tabTitle, trim, when } from './format.ts'

test('prices of a dollar and up keep cents', () => {
  assert.equal(price(46711.17), '$46,711.17')
  assert.equal(price(9.31), '$9.31')
})

test('prices under a dollar keep four significant digits', () => {
  assert.equal(price(0.7831), '$0.7831')
  assert.equal(price(0.04665), '$0.04665')
  assert.equal(price(0.0001234), '$0.0001234')
})

test('tiny prices count their zeros', () => {
  assert.equal(price(0.000003243), '$0.0₅3243')
  assert.equal(price(0.00003687), '$0.0₄3687')
  // Rounds up into the next power of ten: one zero fewer, not a five-digit tail.
  assert.equal(price(0.0000099996), '$0.0₄1000')
})

test('caps are compact', () => {
  assert.equal(cap(939_830_000_000), '$939.83B')
  assert.equal(cap(905_820_000), '$905.82M')
})

test('caps keep two decimals when they end in zero', () => {
  assert.equal(cap(34_200_000_000), '$34.20B')
  assert.equal(cap(160_000_000), '$160.00M')
  assert.equal(cap(1_000_000_000_000), '$1.00T')
})

test('amounts are compact from a hundred thousand up', () => {
  assert.equal(amount(20_119_925), '20.12M')
  assert.equal(amount(21_000_000), '21.00M')
  assert.equal(amount(420_690_000_000_000), '420.69T')
  assert.equal(amount(1_900.4), '1,900')
})

test('display names shorten the long official ones', () => {
  assert.equal(displayName('UNUS SED LEO'), 'LEO')
  assert.equal(displayName('Tether USDt'), 'Tether')
  assert.equal(displayName('Ethena USDe'), 'Ethena')
  assert.equal(displayName('Bitcoin'), 'Bitcoin')
  // CoinMarketCap's notes in brackets after a name are dropped
  assert.equal(displayName('Gram (prev. Toncoin)'), 'Gram')
  assert.equal(displayName('Polygon (prev. MATIC)'), 'Polygon')
  assert.equal(displayName('BitTorrent [New]'), 'BitTorrent')
  assert.equal(displayName('Moo Deng (moodengsol.com)'), 'Moo Deng')
  // (search goes by the name with its note: listedName keeps it)
  assert.equal(listedName('Gram (prev. Toncoin)'), 'Gram (prev. Toncoin)')
  assert.equal(listedName('UNUS SED LEO'), 'LEO')
  // unless nothing a reader of English could say would be left
  assert.equal(displayName('牛来 (Niu Lai)'), '牛来 (Niu Lai)')
  assert.equal(displayName('(Wrapped)'), '(Wrapped)')
})

test('stale says nothing about prices under ten minutes old, then their age', () => {
  const MIN = 60_000
  assert.equal(stale(0), null)
  assert.equal(stale(10 * MIN - 1), null)
  assert.equal(stale(10 * MIN), 'Prices from 10 min ago')
  assert.equal(stale(14.9 * MIN), 'Prices from 14 min ago')
  assert.equal(stale(60 * MIN - 1), 'Prices from 59 min ago')
  assert.equal(stale(60 * MIN), 'Prices from 1 hr ago')
  assert.equal(stale(150 * MIN), 'Prices from 2 hr ago')
})

test('tabTitle reads as a ticker: symbol, price, 24h change', () => {
  assert.equal(tabTitle({ symbol: 'BTC', price: 47955.97, change: 0.4636 }), 'BTC $47,955.97 ↗ 0.46%')
  assert.equal(tabTitle({ symbol: 'SOL', price: 57.62, change: -6.961 }), 'SOL $57.62 ↘ 6.96%')
  // A fall too small to write is not shown as a fall, as on the cards.
  assert.equal(tabTitle({ symbol: 'USDC', price: 0.9999, change: -0.001 }), 'USDC $0.9999 ↗ 0.00%')
  assert.equal(tabTitle({ symbol: 'NEW', price: 1.5, change: null }), 'NEW $1.50')
})

test('moved says which way a price went, as the page writes it', () => {
  assert.equal(moved(46611.49, 46700), 'up')
  assert.equal(moved(0.7697, 0.7683), 'down')
  // a change below what is written is no change to a reader
  assert.equal(moved(46611.491, 46611.494), null)
  assert.equal(moved(0.76971, 0.76972), null)
  assert.equal(moved(1, 1), null)
  // nothing to compare with
  assert.equal(moved(NaN, 5), null)
})

test('a change written as 0.00% is not shown as a fall', () => {
  assert.equal(rising(1.2), true)
  assert.equal(rising(0), true)
  assert.equal(rising(-0.004), true) // written 0.00%
  assert.equal(rising(-0.006), false) // written 0.01%
  assert.equal(rising(-3), false)
})

test('a price a hair under a dollar is not rounded up to a dollar', () => {
  assert.equal(price(0.99996), '$0.9999')
  assert.equal(price(0.999999), '$0.9999')
  assert.equal(price(0.9994), '$0.9994')
  assert.equal(price(1), '$1.00')
})

test('a change is written without its sign, and a missing one as a dash, not as 0.00%', () => {
  assert.equal(percent(1.234), '1.23%')
  assert.equal(percent(-42.1), '42.10%')
  assert.equal(percent(1245.5), '1,245.50%')
  assert.equal(percent(0), '0.00%')
  assert.equal(percent(null), '—')
  assert.equal(percent(NaN), '—')
})

test('prices and caps at the ends of the range', () => {
  assert.equal(price(0.00001234), '$0.0₄1234')
  assert.equal(price(123456.789), '$123,456.79')
  assert.equal(cap(1.72e12), '$1.72T')
  assert.equal(cap(984e6), '$984.00M')
})

test('rolled turns only the characters that changed', () => {
  assert.deepEqual(rolled('$48,094.59', '$48,096.32'), [null, null, null, null, null, null, '4', null, '5', '9'])
  assert.deepEqual(rolled('$1.45', '$1.45'), [null, null, null, null, null])
})

test('rolled turns every digit when the length changes, matched from the right', () => {
  assert.deepEqual(rolled('$9.98', '$10.02'), [null, '', '9', null, '9', '8'])
  assert.deepEqual(rolled('$10.02', '$9.98'), [null, '0', null, '0', '2'])
})

test('rolled reads a counted run of zeros as one character', () => {
  assert.deepEqual(rolled('$0.0₅3244', '$0.0₅3251'), [null, null, null, null, null, null, null, '4', '4'])
})

test('trim drops the zeros a count does not need', () => {
  assert.equal(trim(757_200_000), '757.2M')
  assert.equal(trim(1_000_000_000), '1B')
  assert.equal(trim(21_000_000), '21M')
  assert.equal(trim(20_120_000), '20.12M')
  assert.equal(trim(100_000), '100K')
  assert.equal(trim(1_900), '1,900')
  assert.equal(trim(10_500), '10,500')
})

test('when labels a chart point by its span', () => {
  const at = Date.UTC(2026, 11, 4, 15, 40)
  const today = Date.UTC(2026, 11, 13)
  assert.equal(when(at, '1d', today, 'UTC'), '3:40 PM')
  assert.equal(when(at, '7d', today, 'UTC'), 'Dec 4, 3 PM')
  assert.equal(when(at, '30d', today, 'UTC'), 'Dec 4')
  assert.equal(when(at, '1y', today, 'UTC'), 'Dec 4')
  assert.equal(when(Date.UTC(2025, 11, 20), '1y', today, 'UTC'), 'Dec 20, 2025')
})

test('brief: a change to three figures, a large one no wider than a small one', () => {
  assert.equal(brief(0.12), '0.12%')
  assert.equal(brief(-3.69), '3.69%')
  assert.equal(brief(-25.79), '25.8%')
  assert.equal(brief(134.27), '134%')
  assert.equal(brief(-1234.56), '1,235%')
  // Nothing rounds up into a wider figure.
  assert.equal(brief(9.996), '10.0%')
  assert.equal(brief(99.96), '100%')
  assert.equal(brief(null), '—')
  assert.equal(brief(NaN), '—')
})

test('away: how far a price is from a mark, in words', () => {
  assert.equal(away(59.84, 'below'), '59.8% below')
  assert.equal(away(1.66, 'above'), '1.7% above')
  assert.equal(away(0, 'below'), '0.0% below')
  assert.equal(away(1541.5, 'above'), '1,541.5% above')
})
