import assert from 'node:assert/strict'
import { test } from 'node:test'

import { KEPT_BOOT, KEPT_COOKIE, KEPT_MAX, KEPT_STYLE, above, keptCookie, keptCss, movers, parseKept, withKept, withMoved, withoutKept } from './kept.ts'

test('parseKept reads the ids from the cookie', () => {
  assert.deepEqual(parseKept('24478.5994'), [24478, 5994])
})

test('parseKept drops repeats and anything that is not a positive whole number', () => {
  assert.deepEqual(parseKept('5.5.x.0.-2.1e3.7.8,9.'), [5, 7])
})

test('parseKept gives no ids for no cookie or an empty one, and no more than the limit', () => {
  assert.deepEqual(parseKept(undefined), [])
  assert.deepEqual(parseKept(''), [])
  const many = Array.from({ length: KEPT_MAX + 5 }, (_, i) => i + 1)
  assert.equal(parseKept(many.join('.')).length, KEPT_MAX)
})

test('withKept adds a coin once, and drops the oldest past the limit', () => {
  assert.deepEqual(withKept([1, 2], 3), [1, 2, 3])
  assert.deepEqual(withKept([1, 2], 2), [1, 2])
  const full = Array.from({ length: KEPT_MAX }, (_, i) => i + 1)
  const next = withKept(full, 99)
  assert.equal(next.length, KEPT_MAX)
  assert.equal(next[0], 2)
  assert.equal(next.at(-1), 99)
})

test('withoutKept lets one go', () => {
  assert.deepEqual(withoutKept([1, 2, 3], 2), [1, 3])
  assert.deepEqual(withoutKept([1], 9), [1])
})

test('keptCookie round-trips through parseKept, and clears the cookie for no ids', () => {
  const set = keptCookie([24478, 5994], true)
  assert.match(set, new RegExp(`^${KEPT_COOKIE}=24478\\.5994; Path=/; Max-Age=31536000; SameSite=Lax; Secure$`))
  assert.deepEqual(parseKept(set.split(';')[0].split('=')[1]), [24478, 5994])
  assert.equal(keptCookie([], false), `${KEPT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`)
})

const coin = (id: number, cmc_rank: number) => ({ id, cmc_rank })
const TOP = [coin(1, 1), coin(2, 2)]
const ALL = [...TOP, coin(30, 150), coin(40, 337), coin(50, 420)]

test('withMoved puts a coin where the one it was dropped on is', () => {
  assert.deepEqual(withMoved([1, 2, 3], 1, 3), [2, 3, 1])
  assert.deepEqual(withMoved([1, 2, 3], 3, 1), [3, 1, 2])
  assert.deepEqual(withMoved([1, 2, 3], 1, 2), [2, 1, 3])
})

test('withMoved keeps the coins that are not on the page (9) in the list', () => {
  assert.deepEqual(withMoved([1, 9, 2], 1, 2), [9, 2, 1])
  assert.deepEqual(withMoved([1, 9, 2], 2, 1), [2, 1, 9])
})

test('withMoved changes nothing for a coin that is not kept, or one dropped on itself', () => {
  assert.deepEqual(withMoved([1, 2], 5, 1), [1, 2])
  assert.deepEqual(withMoved([1, 2], 1, 5), [1, 2])
  assert.deepEqual(withMoved([1, 2], 1, 1), [1, 2])
})

test('above puts kept coins over the list in the order they are kept in', () => {
  assert.deepEqual(above(TOP, ALL, [50, 30], null), { found: undefined, kept: [coin(50, 420), coin(30, 150)], rest: TOP })
})

test('above takes a kept coin of the list out of the list: no card is there twice', () => {
  assert.deepEqual(above(TOP, ALL, [40, 2], null), { found: undefined, kept: [coin(40, 337), coin(2, 2)], rest: [coin(1, 1)] })
})

test('above puts a coin search found first, unless it is kept already or in the list', () => {
  assert.deepEqual(above(TOP, ALL, [30], 40), { found: coin(40, 337), kept: [coin(30, 150)], rest: TOP })
  assert.deepEqual(above(TOP, ALL, [40], 40), { found: undefined, kept: [coin(40, 337)], rest: TOP })
  assert.deepEqual(above(TOP, ALL, [], 2), { found: undefined, kept: [], rest: TOP })
})

test('above leaves out a kept coin that is no longer fetched', () => {
  assert.deepEqual(above(TOP, ALL, [999, 40], null), { found: undefined, kept: [coin(40, 337)], rest: TOP })
})

test('above keeps a kept coin over the list whichever side of the last place it is on', () => {
  // Coin 2 is the list's last coin, then (the list is one shorter) just outside it.
  const inside = above(TOP, ALL, [2], null)
  const outside = above([coin(1, 1)], ALL, [2], null)
  assert.deepEqual(inside.kept, [coin(2, 2)])
  assert.deepEqual(outside.kept, [coin(2, 2)])
  assert.deepEqual(inside.rest, [coin(1, 1)])
  assert.deepEqual(outside.rest, [coin(1, 1)])
})

test('movers puts the biggest gain first, or the biggest loss, and a coin with no figure last', () => {
  const coins = [
    { id: 1, pct: 0.3 },
    { id: 2, pct: -4 },
    { id: 3, pct: null },
    { id: 4, pct: 12 },
    { id: 5, pct: 0.3 },
  ]
  const ids = (first: 'gain' | 'loss') => movers(coins, (c) => c.pct, first).map((c) => c.id)
  // 1 and 5 are level: they stay in the order they came in, by market cap.
  assert.deepEqual(ids('gain'), [4, 1, 5, 2, 3])
  assert.deepEqual(ids('loss'), [2, 1, 5, 4, 3])
  // The list given is left as it was.
  assert.deepEqual(coins.map((c) => c.id), [1, 2, 3, 4, 5])
})

test('keptCss shows that many slim loading cards and the line under them, and is empty for none', () => {
  assert.equal(keptCss(3), '.ghost-pin:nth-child(-n+3),.ghost-bar{display:block}.ghost-pin{--n:3}.ghost-pin:nth-child(3){--foot:16px;--rim-foot:0px;--lip:block}main:has(.ghosts)>.bar-top{display:none}')
  assert.equal(keptCss(0), '')
})

// The boot script is the same logic written by hand: run it against a stand-in page.
function boot(cookie: string): { id: string; textContent: string } | null {
  let added: { id: string; textContent: string } | null = null
  const document = {
    cookie,
    createElement: () => ({ id: '', textContent: '' }),
    head: { appendChild: (el: { id: string; textContent: string }) => void (added = el) },
  }
  new Function('document', KEPT_BOOT)(document)
  return added
}

test('the boot script writes the same rule as keptCss(parseKept().length)', () => {
  const many = Array.from({ length: KEPT_MAX + 5 }, (_, i) => i + 1).join('.')
  for (const value of ['1', '1.1027.5426', '5.5.x.0.-2.1e3.8', many]) {
    for (const cookie of [`${KEPT_COOKIE}=${value}`, `theme=dark; ${KEPT_COOKIE}=${value}; other=1`]) {
      const style = boot(cookie)
      assert.equal(style?.id, KEPT_STYLE)
      assert.equal(style?.textContent, keptCss(parseKept(value).length))
    }
  }
})

test('the boot script adds nothing when no coin is pinned or the cookie is another one', () => {
  for (const cookie of ['', 'theme=dark', `${KEPT_COOKIE}=`, `${KEPT_COOKIE}=x.0`, `not-${KEPT_COOKIE}=1.2`]) assert.equal(boot(cookie), null)
})
