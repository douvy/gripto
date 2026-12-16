// The keys that work the page without a pointer, and where each takes the keyboard
// (app/keys.tsx does what they ask).

/** What a key asks for. */
export type Command =
  /** To the next row (1) or the one before (-1). */
  | { do: 'move'; by: 1 | -1 }
  /** The header's period chips, counted from 0. */
  | { do: 'period'; at: number }
  | { do: 'pin' }
  | { do: 'hide' }
  /** Shut the open row. */
  | { do: 'shut' }

/** As much of a KeyboardEvent as is read. */
type Press = { key: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean; repeat?: boolean }

/**
 * The command a key press is, or null: not one of the page's keys.
 *
 * `onRow`: the keyboard's focus is on a row, or in its card. The arrows move between rows
 * only then. Anywhere else they are how the page is scrolled, and stay so; J and K are the
 * way in from there.
 *
 * A press with Command, Ctrl or Alt held is the browser's or the system's, never the page's.
 *
 * A key held down repeats. Moving repeats with it, down the list. Nothing else does: H held
 * a moment too long would hide a coin with every repeat, each one the next.
 */
export function command(e: Press, onRow: boolean): Command | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null
  // Lower case: a letter typed with Caps Lock on, or Shift held, is the same key.
  const key = e.key.toLowerCase()
  if (key === 'j') return { do: 'move', by: 1 }
  if (key === 'k') return { do: 'move', by: -1 }
  if (key === 'arrowdown') return onRow ? { do: 'move', by: 1 } : null
  if (key === 'arrowup') return onRow ? { do: 'move', by: -1 } : null
  if (e.repeat) return null
  if (key === 'p') return { do: 'pin' }
  if (key === 'h') return { do: 'hide' }
  if (key === 'escape') return { do: 'shut' }
  // However many chips there are: one that is not there is not pressed (keys.tsx).
  if (/^[1-9]$/.test(key)) return { do: 'period', at: Number(key) - 1 }
  return null
}

/**
 * What Esc puts away. One press, one thing, the nearest first: the open card; with none
 * open, the row the keyboard is on (the keyboard is taken off it, and no card is lit); with
 * neither, the legend of keys, if it is up (app/legend.tsx knows).
 */
export function shuts(open: boolean, onRow: boolean): 'card' | 'row' | 'legend' {
  return open ? 'card' : onRow ? 'row' : 'legend'
}

/** A key cap in the legend (app/legend.tsx). `n`: the pair that stands for 1 to 4. `help`: `?`. */
export type Cap = 'j' | 'k' | 'enter' | 'p' | 'h' | 'n' | 'help'

/**
 * What a key press is to the legend, or null: nothing to it.
 *
 *   a cap    one of the legend's keys. The legend comes up and that cap lights. An arrow
 *            lights J or K when it does J's or K's work, and Enter lights only on a row,
 *            where it opens the card (inside the card it presses whatever it is on).
 *   'help'   `?`: the legend is asked for, or sent away.
 *   'stir'   the keyboard is being used to get about the page (Tab, an arrow that scrolls
 *            it). The legend comes up, and nothing in it lights: this is how someone who
 *            does not know its keys comes to see them.
 *
 * `where`: the keyboard's focus is on a row, in a row's card, or on neither. `periods`: how
 * many period chips there are; a digit past the last is not a key.
 */
export function cap(e: Press, where: 'row' | 'card' | null, periods: number): Cap | 'stir' | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null
  if (e.key === '?') return 'help'
  if (e.key === 'Enter') return where === 'row' ? 'enter' : null
  // The key is down for as long as it repeats, whether or not it does anything more: read
  // as a first press. (Field by field: a KeyboardEvent's are inherited, and a spread of
  // it copies none of them. The modifiers are known to be up by here.)
  const c = command({ key: e.key }, where !== null)
  if (!c) return e.key === 'Tab' || e.key === 'ArrowDown' || e.key === 'ArrowUp' ? 'stir' : null
  switch (c.do) {
    case 'move':
      return c.by === 1 ? 'j' : 'k'
    case 'period':
      return c.at < periods ? 'n' : null
    case 'pin':
      return 'p'
    case 'hide':
      return 'h'
    case 'shut':
      return null
  }
}

/**
 * The row the keyboard goes to from row `at`: the next one that is on the page, `by` way.
 * `shown`: whether each row is (a hidden coin's is not, and is passed over). Null at either
 * end of the list, which does not wrap: the last row's next is not the first.
 */
export function step(shown: boolean[], at: number, by: 1 | -1): number | null {
  for (let i = at + by; i >= 0 && i < shown.length; i += by) if (shown[i]) return i
  return null
}

/**
 * The row the keyboard lands on when it is on none: the first whose top is clear of the
 * header (`edge`: px down the window), which is the first that can be read. `tops`: each
 * row's top in the window, null for one that is not on the page. If every row is above the
 * edge (the page is at its foot), the last of them. Null when there is no row at all.
 */
export function start(tops: (number | null)[], edge: number): number | null {
  let last: number | null = null
  for (let i = 0; i < tops.length; i++) {
    const top = tops[i]
    if (top === null) continue
    if (top >= edge) return i
    last = i
  }
  return last
}

/**
 * How far the page scrolls (px, down the page) for a card to be in view, by the least scroll
 * that does it. `top` and `bottom`: the card's edges in the window as it is about to be.
 * `was`: where its top is now. It stays there if it can: a row opened by a press is still
 * under the pointer, though a card over it shuts and gives its height back. A row the
 * keyboard moves to is where it will be (`was` is `top`). `room`: how far down the window a
 * card's foot may be: further, and the page goes down by the difference. `up`: the scroll
 * that puts the card at rest under the header, and the furthest down the page goes, so a
 * card under the header comes out to there and one taller than the window is shown from its
 * top.
 */
export function least(top: number, was: number, bottom: number, up: number, room: number): number {
  return Math.min(up, Math.max(top - was, bottom - room))
}
