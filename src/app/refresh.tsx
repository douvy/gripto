'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

// How old the prices on an open page may get. The same five minutes the server keeps a
// CoinMarketCap answer for (coins.ts), so asking more often would only return the same prices.
const EVERY = 5 * 60_000
// How often to look at the clock. A timer in a hidden tab is slowed or stopped by the
// browser, so the age is measured, not counted in ticks.
const LOOK = 30_000

/**
 * Keeps an open page's prices fresh: every five minutes while the tab is in view, and at once
 * on coming back to a tab left longer than that. The server renders the list again and React
 * merges it in, so an open card, the scroll position and the chosen period all stay.
 * Costs no CoinMarketCap credits of its own: the server's five-minute cache is what fetches.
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
  return null
}
