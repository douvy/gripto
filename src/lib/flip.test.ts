import assert from 'node:assert/strict'
import { test } from 'node:test'

import { flipPrice, multiple, pegged } from './flip.ts'

test('price scales with the target cap', () => {
  // HYPE at SOL's cap: 59.07 * 34.34 / 14.79
  assert.equal(flipPrice(59.07, 14.79e9, 34.34e9).toFixed(2), '137.15')
  assert.equal(flipPrice(100, 10e9, 5e9), 50)
})

test('a coin at its own cap keeps its price', () => {
  assert.equal(flipPrice(59.07, 14.79e9, 14.79e9), 59.07)
})

test('a zero cap does not divide', () => {
  assert.equal(flipPrice(1, 0, 5e9), 1)
  assert.equal(multiple(0, 5e9), '1.00×')
})

test('multiples keep fewer decimals as they grow', () => {
  assert.equal(multiple(14.79e9, 34.34e9), '2.32×')
  assert.equal(multiple(14.79e9, 176.97e9), '12.0×')
  assert.equal(multiple(1e9, 938e9), '938×')
  assert.equal(multiple(34.34e9, 14.79e9), '0.43×')
})

test('a very small multiple is not written as zero', () => {
  // BTC at LTC's cap
  assert.equal(multiple(939e9, 4.1e9), '0.004×')
  assert.equal(multiple(939e9, 0.42e9), '0.0004×')
})

test('a coin pegged to something else is told by its tags', () => {
  assert.equal(pegged(['stablecoin', 'usd-stablecoin']), true)
  assert.equal(pegged(['tokenized-gold']), true)
  // a governance token of a stablecoin project is not itself pegged
  assert.equal(pegged(['stablecoin-protocol', 'defi']), false)
  assert.equal(pegged(['mineable', 'pow']), false)
})
