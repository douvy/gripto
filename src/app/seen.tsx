'use client'

import { useEffect } from 'react'

import { moved } from '@/lib/format'
import { SEEN_KEY, parseSeen, snapshot } from '@/lib/seen'

import { tint } from './refresh'

// Once per load of the page: a change of period or of order must not set it off again.
let shown = false

// The cards still to be shown as changed on this arrival, and when the visitor last looked (ms).
type Due = { after: number; way: 'up' | 'down' }
const due = new Map<Element, Due>()
let looked = 0

// From when a small chart's line sets off to when the dot lands on its end (globals.css,
// `mini-dot`): the price takes its colour then.
const LAND = 500
// A card with no small chart to wait for: the first after this long, the rest one by one.
const FIRST = 150
const STEP = 30
// A small chart that has not drawn by now (its file is slow, or failed) is not waited for.
const GIVEN_UP = 1600

/** Colour the card's price `wait` ms from now, if it is still due. Once: it is due no longer. */
function colour(li: Element, wait: number) {
  const d = due.get(li)
  if (!d) return
  due.delete(li)
  setTimeout(() => {
    const figure = li.querySelector<HTMLElement>('[data-flip-price]')
    // A price refreshed in the meantime has been shown as moved already (refresh.tsx).
    if (figure?.isConnected && Number((li as HTMLElement).dataset.price) === d.after) tint(figure, d.way)
  }, wait)
}

/** When the visitor last looked (ms), if this card's price has changed since and that is still to be shown. Else null. */
export function since(li: Element): number | null {
  return due.has(li) ? looked : null
}

/** The card's small chart sets off in `wait` ms (mini-spark.tsx): its price is coloured as the dot lands. */
export function landed(li: Element, wait: number) {
  colour(li, wait + LAND)
}

/**
 * "Since you last looked": on arriving, each price in view that has changed since this
 * visitor's last visit is shown as changed, in two places at one moment.
 * The small chart: its line is time, so the last look is a place on it. The stretch from
 * there to the end is drawn in white, the ink of the figures, and cools to the line's own
 * colour (mini-spark.tsx). White says only that it is new, not which way it went: the
 * line is a shape from a file redrawn hourly, and cannot be held to a direction.
 * The price: as the line's dot lands all of it is coloured, green if it has risen since
 * and red if it has fallen (`tint`, refresh.tsx), and the two fade together. As a price
 * is coloured when it moves in an open page.
 * The prices themselves are the current ones from the first frame: this only colours
 * them. A tab that was left open and come back to is not an arrival: refresh.tsx shows
 * what moved there.
 *
 * What was seen is kept in this browser (lib/seen.ts), written as the page is left. Under a
 * week old, or it is not compared with. Rendered with the list (coin-list.tsx), so it runs
 * when the cards are there. Renders nothing.
 *
 * Not for a reader who has asked for less motion, as with the prices that turn over
 * (refresh.tsx), and then nothing is kept either: there is nothing to keep it for.
 */
export function Seen() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Each card carries its coin's id and its price as a number (coin-list.tsx).
    const cards = () => [...document.querySelectorAll<HTMLElement>('li[data-id][data-price]')]
    if (!shown) {
      shown = true
      let seen = null
      try {
        seen = parseSeen(localStorage.getItem(SEEN_KEY), Date.now())
      } catch {
        // A browser that refuses to store anything: nothing was seen.
      }
      looked = seen?.at ?? 0
      let alone = 0
      for (const li of seen ? cards() : []) {
        const before = seen?.prices.get(Number(li.dataset.id))
        const after = Number(li.dataset.price)
        // No change to the written figure (always so within the five minutes the server
        // keeps a price for) is no change.
        const way = before === undefined ? null : moved(before, after)
        if (before === undefined || !way) continue
        // Only the cards in view. A hidden coin's is not laid out: no height.
        const box = li.getBoundingClientRect()
        if (!box.height || box.bottom < 0 || box.top > window.innerHeight) continue
        due.set(li, { after, way })
        // No small chart to go with: the 1H list has none, nor has a very narrow phone.
        if (!li.querySelector<HTMLElement>('[data-mini]')?.offsetWidth) colour(li, FIRST + alone++ * STEP)
      }
      setTimeout(() => [...due.keys()].forEach((li) => colour(li, 0)), GIVEN_UP)
    }
    // Kept as the page is left: when it goes out of sight (the last a phone may say of it)
    // and when it is unloaded. The number each card carries, not the figure's text, which
    // may be mid-change. With no cards (the list failed to load) the last one kept stays.
    const keep = () => {
      const rows = cards().map((li) => ({ id: Number(li.dataset.id), price: Number(li.dataset.price) }))
      if (!rows.length) return
      try {
        localStorage.setItem(SEEN_KEY, snapshot(rows, Date.now()))
      } catch {
        // Not stored: the next visit has nothing to compare with.
      }
    }
    const gone = () => {
      if (document.hidden) keep()
    }
    document.addEventListener('visibilitychange', gone)
    addEventListener('pagehide', keep)
    return () => {
      document.removeEventListener('visibilitychange', gone)
      removeEventListener('pagehide', keep)
    }
  }, [])
  return null
}
