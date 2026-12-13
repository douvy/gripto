import assert from 'node:assert/strict'
import { test } from 'node:test'

import { matched, search, type Hit } from './search.ts'

const coin = (rank: number, name: string, symbol: string): Hit => ({ id: rank, name, symbol, rank, price: 1, change: 0 })
const coins = [coin(1, 'Bitcoin', 'BTC'), coin(2, 'Ethereum', 'ETH'), coin(5, 'Solana', 'SOL'), coin(14, 'Bitcoin Cash', 'BCH'), coin(40, 'Ethereum Classic', 'ETC'), coin(212, 'Sol Token', 'SOLT'), coin(300, 'Wrapped Thing', 'ETHX')]
const names = (q: string) => search(coins, q).map((c) => c.symbol)

test('nothing typed gives the list from the top', () => {
  assert.deepEqual(search(coins, '  ', 2).map((c) => c.symbol), ['BTC', 'ETH'])
})

test('the exact ticker comes first, then prefixes by rank', () => {
  assert.deepEqual(names('sol'), ['SOL', 'SOLT'])
  assert.deepEqual(names('eth'), ['ETH', 'ETC', 'ETHX'])
})

test('a later word of the name matches, after names that begin with it', () => {
  assert.deepEqual(names('cash'), ['BCH'])
  assert.deepEqual(names('bit'), ['BTC', 'BCH'])
  assert.deepEqual(names('classic'), ['ETC'])
})

test('a former name in brackets after the name is found', () => {
  const renamed = [...coins, coin(22, 'Gram (prev. Toncoin)', 'GRAM'), coin(60, 'Polygon (prev. MATIC)', 'POL')]
  assert.deepEqual(search(renamed, 'toncoin').map((c) => c.symbol), ['GRAM'])
  assert.deepEqual(search(renamed, 'matic').map((c) => c.symbol), ['POL'])
})

test('a match inside a word is found last, and no match is nothing', () => {
  assert.deepEqual(names('coin'), ['BTC', 'BCH'])
  assert.deepEqual(names('zzz'), [])
})

test('the letters typed are found in a name, whatever their case', () => {
  assert.deepEqual(matched('Tether', ' ETH '), [1, 4])
  assert.deepEqual(matched('Ethereum Classic', 'eth'), [0, 3])
  assert.equal(matched('Bitcoin', 'eth'), null)
  assert.equal(matched('Bitcoin', '  '), null)
})
