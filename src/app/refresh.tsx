'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { moved, price, rolled } from '@/lib/format'

// How old the prices on an open page may get. The same five minutes the server keeps a
// CoinMarketCap answer for (coins.ts), so asking more often would only return the same prices.
const EVERY = 5 * 60_000
// How often to look at the clock. A timer in a hidden tab is slowed or stopped by the
// browser, so the age is measured, not counted in ticks.
const LOOK = 30_000
// A price that changed turns over to the new one like a counter: only the characters that
// changed move (lib/format.ts, `rolled`), up for a rise and down for a fall, and the figure
// is for a moment in the colour of its change (the cards' own green and red).
const TINT = { up: '#62d67e', down: '#f07b7a' }
const FADE = 650
const ROLL = 240
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
// One row after another, this far apart: several prices change at once.
const RIPPLE = 18

// The latest turn of each figure: one that is overtaken does not tidy up after the next.
const turns = new WeakMap<Element, object>()

/**
 * Write `after` in `figure` (a card's price), turning over the characters that differ from
 * `before`. Each of those is a cell as wide and tall as the character, clipped to itself, with
 * the new character in it and the old one laid over it: both slide one cell, and the old one
 * is out of sight when it has left (and if this markup is ever written again without the
 * animation: flip-list.tsx keeps a held card's price as HTML). No width changes: the
 * figures are tabular. When it is over the figure is one text again, as React wrote it.
 */
function turn(figure: HTMLElement, before: string, after: string, way: 'up' | 'down', delay: number) {
  const dir = way === 'up' ? 1 : -1
  const timing = { duration: ROLL, delay, easing: EASE, fill: 'backwards' as const }
  const mine = {}
  turns.set(figure, mine)
  figure.textContent = ''
  let last: Animation | undefined
  rolled(before, after).forEach((old, i) => {
    const ch = [...after][i]
    if (old === null) return figure.append(ch)
    const cell = document.createElement('span')
    cell.style.cssText = 'display:inline-block;position:relative;clip-path:inset(0)'
    const now = document.createElement('span')
    now.style.display = 'inline-block'
    now.textContent = ch
    const was = document.createElement('span')
    was.ariaHidden = 'true'
    was.style.cssText = 'position:absolute;inset:0;opacity:0'
    was.textContent = old
    cell.append(now, was)
    figure.append(cell)
    now.animate([{ transform: `translateY(${dir * 100}%)` }, { transform: 'none' }], timing)
    last = was.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-dir * 100}%)`, opacity: 1 }], timing)
  })
  // The last keyframe names no colour: it is whatever the figure's own is.
  figure.animate([{ color: TINT[way] }, { color: TINT[way], offset: 0.4 }, {}], { duration: FADE, delay, easing: 'ease-out' })
  last?.finished.then(
    () => {
      const li = figure.closest('li')
      if (turns.get(figure) === mine && figure.isConnected && !li?.hasAttribute('data-flip-drag')) figure.textContent = after
    },
    () => {}, // cancelled: the figure was written over
  )
}

/**
 * Keeps an open page's prices fresh: every five minutes while the tab is in view, and at once
 * on coming back to a tab left longer than that. The server renders the list again and React
 * merges it in, so an open card, the scroll position and the chosen period all stay.
 * Costs no CoinMarketCap credits of its own: the server's five-minute cache is what fetches.
 * And shows which prices moved when they do (below).
 */
export function Refresh() {
  const router = useRouter()
  useEffect(() => {
    let last = Date.now()
    const look = () => {
      if (document.hidden || Date.now() - last < EVERY) return
      // Not under a card that is being dragged (flip-list.tsx is writing its price): the next
      // look gets it.
      if (document.documentElement.hasAttribute('data-flipping')) return
      last = Date.now()
      router.refresh()
    }
    const timer = setInterval(look, LOOK)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [router])

  // When fresh prices land, the ones that moved show it: each card carries its price as a
  // number (`li[data-price]`, coin-list.tsx), and a change to that is a change of price. Told
  // from the old number and the new one, there and then: nothing is kept, and nothing happens
  // on the first load. Only the cards in view, one after another in a quick ripple, not all at
  // one instant. Not for a reader who has asked for less motion, and not on the card being
  // dragged, whose price flip-list.tsx is writing.
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const seen = new MutationObserver((changes) => {
      let n = 0
      for (const { target, oldValue } of changes) {
        const li = target as HTMLElement
        const before = Number(oldValue ?? NaN)
        const after = Number(li.dataset.price)
        const way = moved(before, after)
        const figure = li.querySelector<HTMLElement>('[data-flip-price]')
        if (!way || !figure || li.hasAttribute('data-flip-drag')) continue
        const box = li.getBoundingClientRect()
        if (box.bottom < 0 || box.top > window.innerHeight) continue
        turn(figure, price(before), price(after), way, n++ * RIPPLE)
      }
    })
    seen.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-price'], attributeOldValue: true })
    return () => seen.disconnect()
  }, [])
  return null
}
