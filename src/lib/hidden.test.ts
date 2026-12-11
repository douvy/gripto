import assert from 'node:assert/strict'
import { test } from 'node:test'

import { HIDDEN_BOOT, HIDDEN_KEY, HIDDEN_STYLE, hiddenCss, parseHidden } from './hidden.ts'

test('parseHidden reads a stored list of ids', () => {
  assert.deepEqual(parseHidden('[1,1027,74]'), [1, 1027, 74])
})

test('parseHidden drops repeats and anything that is not a positive whole number', () => {
  assert.deepEqual(parseHidden('[5,5,"7",0,-2,1.5,null,8]'), [5, 8])
})

test('parseHidden gives no ids for nothing stored, for another shape and for broken JSON', () => {
  assert.deepEqual(parseHidden(null), [])
  assert.deepEqual(parseHidden('{"1":true}'), [])
  assert.deepEqual(parseHidden('[1,'), [])
})

test('hiddenCss hides each coin by its card, and is empty for none', () => {
  assert.equal(hiddenCss([1, 74]), 'li[data-id="1"],li[data-id="74"]{display:none}.hidden-shelf{display:flex}')
  assert.equal(hiddenCss([]), '')
})

// The boot script is the same logic written by hand: run it against a stand-in page.
function boot(stored: string | null): { id: string; textContent: string } | null {
  let added: { id: string; textContent: string } | null = null
  const document = {
    createElement: () => ({ id: '', textContent: '' }),
    head: { appendChild: (el: { id: string; textContent: string }) => (added = el) },
  }
  const localStorage = { getItem: (key: string) => (key === HIDDEN_KEY ? stored : null) }
  new Function('document', 'localStorage', HIDDEN_BOOT)(document, localStorage)
  return added
}

test('the boot script writes the same rule as hiddenCss(parseHidden())', () => {
  for (const stored of ['[1,1027,74]', '[5,5,"7",0,-2,1.5,null,8]', '[32196]']) {
    const style = boot(stored)
    assert.equal(style?.id, HIDDEN_STYLE)
    assert.equal(style?.textContent, hiddenCss(parseHidden(stored)))
  }
})

test('the boot script adds nothing when no coin is hidden or the value is broken', () => {
  for (const stored of [null, '[]', '{"1":true}', '[1,', '["x"]']) assert.equal(boot(stored), null)
})
