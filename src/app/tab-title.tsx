'use client'

import { useEffect } from 'react'

import { tabTitle } from '@/lib/format'
import type { Hit } from '@/lib/search'

// How often a tab that is out of sight looks for a new price: as often as there is one.
const EVERY = 5 * 60_000
// How soon it looks again when the answer was an old one (see `poll`).
const AGAIN = 8_000
// Older than this, a price is not put in the tab: the page's own limit (lib/format.ts, `stale`).
const OLD = 10 * 60_000

/**
 * While the page is out of sight, its tab says a price: the coin whose card was open, or
 * else the first card of the list (a pinned coin, or Bitcoin), as "BTC $47,955.97 ↗ 0.46%".
 * A price can then be checked from another tab without coming back.
 *
 * Only while out of sight. In view the tab keeps the page's own title: the page is saying the
 * prices itself, and a bookmark, the home screen and a shared link all take their name from
 * the title at that moment.
 *
 * The price comes from /api/coins, the list the search box uses: a cached file, so a tab left
 * open costs the server nothing and CoinMarketCap no credits. The page itself is not kept
 * fresh while hidden (refresh.tsx does that on coming back). A price that cannot be vouched
 * for is not shown: if the request fails, or its prices are over ten minutes old, the tab
 * goes back to the page's title until a fresh one arrives.
 */
export function TabTitle() {
  useEffect(() => {
    // The page's own title, kept while a price stands in for it. Empty: nothing to put back.
    let own = ''
    let timer: ReturnType<typeof setTimeout> | undefined
    // Each time the page goes out of sight is a run: an answer that lands after it has come
    // back, or gone again, belongs to a run that is over and changes nothing.
    let run = 0
    const stop = () => {
      run++
      clearTimeout(timer)
      if (own) document.title = own
      own = ''
    }
    const poll = async (id: number, mine: number, retried: boolean) => {
      let title: string | null = null
      let old = false
      try {
        const res = await fetch('/api/coins')
        if (res.ok) {
          // Both by the server's clock: when the prices were fetched, and when this was sent.
          const at = Date.parse(res.headers.get('x-fetched-at') ?? '')
          const sent = Date.parse(res.headers.get('date') ?? '') || Date.now()
          old = !(sent - at < OLD) // and when there is no fetch time to go by
          const coin = ((await res.json()) as Hit[]).find((c) => c.id === id)
          if (coin && !old) title = tabTitle(coin)
        }
      } catch {
        // Offline: the page's title, and another look later.
      }
      if (mine !== run) return
      document.title = title ?? own
      // The file is served from a cache and renewed behind it, so after a quiet hour the first
      // answer is an old one with a fresh one a moment behind: one early look, then the usual.
      timer = setTimeout(() => void poll(id, mine, old), old && !retried ? AGAIN : EVERY)
    }
    const change = () => {
      stop()
      if (!document.hidden) return
      // The open card, or the first one that is shown (a hidden coin's card is not laid out).
      const li =
        document.querySelector<HTMLElement>('li[data-open]') ??
        [...document.querySelectorAll<HTMLElement>('li[data-i]')].find((l) => l.offsetParent !== null)
      const id = Number(li?.dataset.id)
      if (!id) return
      own = document.title
      void poll(id, run, false)
    }
    document.addEventListener('visibilitychange', change)
    return () => {
      document.removeEventListener('visibilitychange', change)
      stop()
    }
  }, [])
  return null
}
