import assert from 'node:assert/strict'
import { test } from 'node:test'

import { cap, command, least, shuts, start, step } from './keys.ts'

test('J and K move between rows from anywhere', () => {
  assert.deepEqual(command({ key: 'j' }, false), { do: 'move', by: 1 })
  assert.deepEqual(command({ key: 'k' }, false), { do: 'move', by: -1 })
  assert.deepEqual(command({ key: 'j' }, true), { do: 'move', by: 1 })
})

test('the arrows move between rows only once the keyboard is on one', () => {
  assert.deepEqual(command({ key: 'ArrowDown' }, true), { do: 'move', by: 1 })
  assert.deepEqual(command({ key: 'ArrowUp' }, true), { do: 'move', by: -1 })
  // Anywhere else they scroll the page.
  assert.equal(command({ key: 'ArrowDown' }, false), null)
  assert.equal(command({ key: 'ArrowUp' }, false), null)
})

test('pin, hide and shut', () => {
  assert.deepEqual(command({ key: 'p' }, false), { do: 'pin' })
  assert.deepEqual(command({ key: 'h' }, false), { do: 'hide' })
  assert.deepEqual(command({ key: 'Escape' }, false), { do: 'shut' })
})

test('a digit is the period chip of that number', () => {
  assert.deepEqual(command({ key: '1' }, false), { do: 'period', at: 0 })
  assert.deepEqual(command({ key: '4' }, false), { do: 'period', at: 3 })
  assert.equal(command({ key: '0' }, false), null)
})

test('Caps Lock and Shift are the same key', () => {
  assert.deepEqual(command({ key: 'J' }, false), { do: 'move', by: 1 })
  assert.deepEqual(command({ key: 'P' }, false), { do: 'pin' })
})

test('a key held with Command, Ctrl or Alt is not the page’s', () => {
  // Command P prints, Command H hides the window, Ctrl K is the search box.
  assert.equal(command({ key: 'p', metaKey: true }, false), null)
  assert.equal(command({ key: 'h', metaKey: true }, false), null)
  assert.equal(command({ key: 'k', ctrlKey: true }, false), null)
  assert.equal(command({ key: 'j', altKey: true }, false), null)
  assert.equal(command({ key: 'ArrowDown', metaKey: true }, true), null)
})

test('any other key is nothing', () => {
  for (const key of ['a', 'Enter', ' ', 'Tab', '/', 'ArrowLeft', 'Shift', 'Dead']) assert.equal(command({ key }, true), null)
})

test('the next row, and the one before', () => {
  const shown = [true, true, true]
  assert.equal(step(shown, 0, 1), 1)
  assert.equal(step(shown, 2, -1), 1)
})

test('a hidden coin’s row is passed over', () => {
  const shown = [true, false, false, true, true]
  assert.equal(step(shown, 0, 1), 3)
  assert.equal(step(shown, 3, -1), 0)
})

test('the list does not wrap', () => {
  assert.equal(step([true, true], 1, 1), null)
  assert.equal(step([true, true], 0, -1), null)
  // Nor onto a hidden row at either end.
  assert.equal(step([true, true, false], 1, 1), null)
  assert.equal(step([false, true, true], 1, -1), null)
})

test('with no row to move from, the first that is clear of the header', () => {
  // Rows 0 and 1 are under a header 65px tall; row 2 is the first that can be read.
  assert.equal(start([-120, -34, 52 + 65, 138 + 65], 65), 2)
  // At the top of the page that is the first row.
  assert.equal(start([111, 197], 65), 0)
  // A row whose top is exactly at the edge is clear of it.
  assert.equal(start([65, 151], 65), 0)
})

test('a row that is not on the page is not where the keyboard starts', () => {
  assert.equal(start([null, null, 111, 197], 65), 2)
})

test('at the foot of the page, the last row', () => {
  assert.equal(start([-900, -814, null], 65), 1)
})

test('no rows, no start', () => {
  assert.equal(start([], 65), null)
  assert.equal(start([null, null], 65), null)
})

test('a key of the legend lights its own cap', () => {
  assert.equal(cap({ key: 'j' }, null, 4), 'j')
  assert.equal(cap({ key: 'K' }, null, 4), 'k')
  assert.equal(cap({ key: 'p' }, 'row', 4), 'p')
  assert.equal(cap({ key: 'h' }, 'card', 4), 'h')
  assert.equal(cap({ key: '?' }, null, 4), 'help')
})

test('an arrow lights J or K where it does their work, and only brings the legend up where it scrolls', () => {
  assert.equal(cap({ key: 'ArrowDown' }, 'row', 4), 'j')
  assert.equal(cap({ key: 'ArrowUp' }, 'card', 4), 'k')
  assert.equal(cap({ key: 'ArrowDown' }, null, 4), 'stir')
  assert.equal(cap({ key: 'ArrowUp' }, null, 4), 'stir')
})

test('Tab brings the legend up and lights nothing', () => {
  assert.equal(cap({ key: 'Tab' }, null, 4), 'stir')
  assert.equal(cap({ key: 'Tab' }, 'row', 4), 'stir')
})

test('Enter lights only on a row, where it opens the card', () => {
  assert.equal(cap({ key: 'Enter' }, 'row', 4), 'enter')
  assert.equal(cap({ key: 'Enter' }, 'card', 4), null)
  assert.equal(cap({ key: 'Enter' }, null, 4), null)
})

test('a digit lights the pair only if there is a chip of that number', () => {
  assert.equal(cap({ key: '1' }, null, 4), 'n')
  assert.equal(cap({ key: '4' }, null, 4), 'n')
  assert.equal(cap({ key: '5' }, null, 4), null)
  assert.equal(cap({ key: '0' }, null, 4), null)
})

test('the legend takes no notice of Esc, other keys, or a key with a modifier held', () => {
  assert.equal(cap({ key: 'Escape' }, 'row', 4), null)
  assert.equal(cap({ key: 'a' }, null, 4), null)
  assert.equal(cap({ key: ' ' }, 'row', 4), null)
  assert.equal(cap({ key: 'j', metaKey: true }, null, 4), null)
  assert.equal(cap({ key: 'Tab', altKey: true }, null, 4), null)
  assert.equal(cap({ key: '?', ctrlKey: true }, null, 4), null)
})

test('a held key goes on moving, and does nothing else twice', () => {
  assert.deepEqual(command({ key: 'j', repeat: true }, false), { do: 'move', by: 1 })
  assert.deepEqual(command({ key: 'ArrowUp', repeat: true }, true), { do: 'move', by: -1 })
  assert.equal(command({ key: 'h', repeat: true }, true), null)
  assert.equal(command({ key: 'p', repeat: true }, true), null)
  assert.equal(command({ key: '3', repeat: true }, false), null)
  assert.equal(command({ key: 'Escape', repeat: true }, true), null)
  // Its cap stays lit for as long as it is down.
  assert.equal(cap({ key: 'h', repeat: true }, 'row', 4), 'h')
})

test('a real key event has its fields on its prototype, and is read all the same', () => {
  // A KeyboardEvent's `key` is a getter it inherits: copying the event's own fields loses it.
  class Event {
    get key() {
      return 'h'
    }
    get repeat() {
      return true
    }
  }
  assert.equal(cap(new Event(), 'row', 4), 'h')
  assert.equal(command(new Event(), true), null)
})

test('Esc puts one thing away, the nearest first: the open card, then the row, then the legend', () => {
  assert.equal(shuts(true, true), 'card')
  assert.equal(shuts(true, false), 'card')
  assert.equal(shuts(false, true), 'row')
  assert.equal(shuts(false, false), 'legend')
})

test('a card in view is opened where it is: the page does not move', () => {
  // top at 300, foot at 700, in a window with room to 884; at rest it would be 220 higher
  assert.equal(least(300, 300, 700, 220, 884), 0)
})

test('a card whose foot is under the window goes up by what is cut off, and no more', () => {
  assert.equal(least(600, 600, 1000, 520, 884), 116)
})

test('a card taller than the window is shown from its top', () => {
  assert.equal(least(300, 300, 1400, 220, 884), 220)
})

test('a row under the header comes out to where a card rests', () => {
  assert.equal(least(40, 40, 120, -40, 884), -40)
})

test('a pressed row stays under the pointer when a card over it shuts', () => {
  // the card over it gives 320px back: the row would be at 180, and was pressed at 500
  assert.equal(least(180, 500, 560, 100, 884), -320)
  // and still goes up by what of its own foot would be cut off, from there
  assert.equal(least(380, 700, 1100, 300, 884), 216)
})

