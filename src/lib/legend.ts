// When the legend of keys is up (app/legend.tsx draws it and listens; this says what each
// thing that happens to it does). It comes up in three ways, and how it came says how long
// it stays:
//
//   a look      the pointer is on the `?`, or on the rows once they are up. It goes AWAY ms
//               after the pointer has left both.
//   kept        the `?` was pressed (the button, or the key). It stays until it is sent
//               away: the `?` again, either kind, or Esc. Not by a press somewhere else on
//               the page: it is kept up to be read while the page is used.
//   in passing  the keyboard is used on the page. It goes REST ms after the last key.

export const REST = 4000
export const AWAY = 300

export type Legend = {
  /** It is showing. */
  up: boolean
  /** It was asked to stay. */
  kept: boolean
  /** The pointer is on it. */
  over: boolean
  /**
   * The pointer sent it away and has not left since: being there is not a look. Without
   * this, a press on the `?` that shuts it would be undone at once by the pointer that made
   * it, which is still on the `?`.
   */
  spent: boolean
}

export const DOWN: Legend = { up: false, kept: false, over: false, spent: false }

/**
 * What happens to it:
 *   enter, leave   the pointer comes onto it, or goes off it
 *   press          the `?` button is pressed (a click, or Enter with the focus on it)
 *   help           the `?` key
 *   key            the keyboard is used on the page
 *   esc            Esc, with no card open to take it (keys.tsx)
 *   time           the wait that was last asked for is over
 */
export type Told = 'enter' | 'leave' | 'press' | 'help' | 'key' | 'esc' | 'time'

/**
 * The legend after `told`, and what to do about the clock: a number of ms to wait before
 * telling it 'time' (any wait under way is dropped for it), or null for no wait at all.
 */
export function tell(s: Legend, told: Told): [Legend, number | null] {
  const away: [Legend, null] = [{ up: false, kept: false, over: s.over, spent: s.over }, null]
  switch (told) {
    case 'enter':
      if (s.spent) return [{ ...s, over: true }, null]
      return [{ ...s, up: true, over: true }, null]
    case 'leave':
      return [{ ...s, over: false, spent: false }, s.up && !s.kept ? AWAY : null]
    case 'press':
      // Up as a look or in passing, a press asks it to stay. Kept, a press sends it away.
      return s.kept ? away : [{ ...s, up: true, kept: true, spent: false }, null]
    case 'help':
      // The key is written beside the rows as the way to dismiss them: up, it does, however
      // they came.
      return s.up ? away : [{ ...s, up: true, kept: true, spent: false }, null]
    case 'key':
      return [{ ...s, up: true }, s.kept || (s.over && !s.spent) ? null : REST]
    case 'esc':
      return s.up ? away : [s, null]
    case 'time':
      return [s.kept || (s.over && !s.spent) ? s : { ...s, up: false }, null]
  }
}
