// Which coin the capy goes to look at when it is pressed (app/capy-peek.tsx).

/** How it takes what it finds: the best of them is up (or flat), or every one of them is down. */
export type Mood = 'up' | 'down'

// Only the first few cards are looked at.
const LIMIT = 5

/**
 * The best performer among the first five cards, from their changes in the order they are
 * shown (null: a coin with no figure, passed over). The first of two that tie. When all of
 * them are down, that is the one that is down the least. Null when none has a figure.
 */
export function best(changes: (number | null)[]): { at: number; mood: Mood } | null {
  let at = -1
  let top = -Infinity
  changes.slice(0, LIMIT).forEach((c, i) => {
    if (c !== null && Number.isFinite(c) && c > top) {
      top = c
      at = i
    }
  })
  return at < 0 ? null : { at, mood: top < 0 ? 'down' : 'up' }
}
