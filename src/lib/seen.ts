// What this visitor last saw, kept in this browser only: when the page was last in view, and
// the prices on it then. On the next visit each small chart is parted at that moment, and
// the prices that have changed since are coloured for a beat (seen.tsx). The prices on the
// page are always the current ones; these are only what they are compared with. One
// snapshot, written over on each visit. Nothing is sent anywhere, so not a cookie (the
// server would be sent it with every request).

/** Where the snapshot is kept, in localStorage: `{ at: ms, coins: { [id]: price } }`. */
export const SEEN_KEY = 'gripto:seen'
/** Older than this (ms), a snapshot is not compared with: a week. */
export const SEEN_MAX = 7 * 24 * 60 * 60_000
// More coins than the page ever has cards for: a hand-edited value cannot make this long.
const MOST = 150

/** A snapshot as read: when it was taken (ms), and the prices then by coin id (CoinMarketCap's). */
export type Seen = { at: number; prices: Map<number, number> }

/**
 * The stored value, as of `now` (ms). Null for nothing stored, for anything unexpected
 * (hand-edited, another version's), and for a snapshot over a week old. A coin with an id
 * or a price that cannot be one is left out.
 */
export function parseSeen(raw: string | null, now: number): Seen | null {
  try {
    const value: unknown = JSON.parse(raw ?? 'null')
    if (typeof value !== 'object' || value === null) return null
    const { at, coins } = value as { at?: unknown; coins?: unknown }
    if (typeof at !== 'number' || !Number.isFinite(at) || now - at > SEEN_MAX) return null
    if (typeof coins !== 'object' || coins === null || Array.isArray(coins)) return null
    const prices = new Map<number, number>()
    for (const [key, price] of Object.entries(coins)) {
      if (prices.size >= MOST) break
      const id = Number(key)
      if (Number.isInteger(id) && id > 0 && typeof price === 'number' && Number.isFinite(price) && price > 0) prices.set(id, price)
    }
    return { at, prices }
  } catch {
    return null // broken JSON
  }
}

/** What to store: the page's prices as they stand at `now` (ms). */
export function snapshot(rows: { id: number; price: number }[], now: number): string {
  return JSON.stringify({ at: now, coins: Object.fromEntries(rows.slice(0, MOST).map((r) => [r.id, r.price])) })
}

/**
 * Where the last look falls along a chart that covers `span` ms and ends at `now`: 0 at
 * its start, 1 at its end. 0 too for a look from before the chart began: all of it has
 * happened since. Null for a look that is not in the past (a clock put back).
 */
export function seamAt(at: number, now: number, span: number): number | null {
  if (at >= now) return null
  return Math.max(0, 1 - (now - at) / span)
}
