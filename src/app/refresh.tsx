'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { moved } from '@/lib/format'

// How old the prices on an open page may get. The same five minutes the server keeps a
// CoinMarketCap answer for (coins.ts), so asking more often would only return the same prices.
const EVERY = 5 * 60_000
// How often to look at the clock. A timer in a hidden tab is slowed or stopped by the
// browser, so the age is measured, not counted in ticks.
const LOOK = 30_000
// A price that changed is written for a moment in the colour of its change (the cards' own
// green and red), then fades back to white.
const TINT = { up: '#62d67e', down: '#f07b7a' }
const FADE = 1800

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
  // from the old number and the new one, there and then: nothing is kept. Down the list in a
  // quick ripple (18ms a row), not all at one instant. Not for a reader who has asked for less
  // motion, and not on the card being dragged, whose price flip-list.tsx is writing.
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const seen = new MutationObserver((changes) => {
      for (const { target, oldValue } of changes) {
        const li = target as HTMLElement
        const way = moved(Number(oldValue ?? NaN), Number(li.dataset.price))
        const figure = li.querySelector('[data-flip-price]')
        if (!way || !figure || li.hasAttribute('data-flip-drag')) continue
        // The last keyframe names no colour: it is whatever the figure's own is.
        figure.animate([{ color: TINT[way] }, { color: TINT[way], offset: 0.3 }, {}], {
          duration: FADE,
          delay: Math.min(Number(li.dataset.i) || 0, 30) * 18,
          easing: 'ease-out',
        })
      }
    })
    seen.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-price'], attributeOldValue: true })
    return () => seen.disconnect()
  }, [])
  return null
}
