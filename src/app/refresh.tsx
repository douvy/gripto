'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { moved, price, rolled, stale } from '@/lib/format'

// How old the prices on an open page may get. The same five minutes the server keeps a
// CoinMarketCap answer for (coins.ts), so asking more often would only return the same prices.
const EVERY = 5 * 60_000
// How often to look at the clock. A timer in a hidden tab is slowed or stopped by the
// browser, so the age is measured, not counted in ticks.
const LOOK = 30_000
// How soon to ask again when the answer that arrived was already older than EVERY (below).
const AGAIN = 1_500
// Coming back to the page asks at once, unless it has only just asked.
const BACK = 15_000
// A price that changed turns over to the new one like a counter: only the characters that
// changed move (lib/format.ts, `rolled`), up for a rise and down for a fall, and the figure
// is for a moment in the colour of its change (the cards' own green and red).
const TINT = { up: '#14c94d', down: '#ff4a4d' }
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

// A price coloured against the visitor's last visit (seen.tsx): how long in all, and the
// parts of that by which the colour is fully in and at which it starts to go.
const SEEN = 900
const SEEN_IN = 80 / SEEN
const SEEN_OUT = 300 / SEEN

/**
 * Colour a price for a moment, in the green of a rise or the red of a fall: all of it, as
 * when it turns over (`turn`). Coloured only from the first digit that had changed, it was
 * a number in two colours. Nothing is written and nothing moves: the figure is the price
 * as it stands. The colour is in by 80ms (not at once: the figure is already on screen,
 * and a cut to green is a flicker), stays until 300ms and is gone by 900ms.
 */
export function tint(figure: HTMLElement, way: 'up' | 'down') {
  // The first and last keyframes name no colour: they are the figure's own. The easing is
  // the last stretch's alone.
  figure.animate([{}, { color: TINT[way], offset: SEEN_IN }, { color: TINT[way], offset: SEEN_OUT, easing: 'ease-out' }, {}], SEEN)
}

/**
 * Keeps an open page's prices fresh: every five minutes while the tab is in view, and at once
 * on coming back to it. The server renders the list again and React
 * merges it in, so an open card, the scroll position and the chosen period all stay.
 * Costs no CoinMarketCap credits of its own: the server's five-minute cache is what fetches.
 * And shows which prices moved when they do (below).
 *
 * And says so when it could not: `at` is when the server fetched these prices and `age` how
 * old they were when it sent them, both by the server's clock (coin-list.tsx, `Fresh`). The
 * time since is added by this device's clock, so a phone with the wrong time raises no false
 * alarm. Under ten minutes nothing is shown (lib/format.ts, `stale`); past that, one line
 * under the header, until fresh prices land. That happens when the device is offline, when
 * CoinMarketCap is failing, or when a page was left asleep.
 */
export function Refresh({ at, age }: { at?: number; age?: number }) {
  const router = useRouter()
  // How old the prices are now, as last looked: null until looked at (and on the server).
  const [old, setOld] = useState<number | null>(null)
  // The early asks spent on the answer held (by its fetch time): see `early`.
  const tries = useRef<{ at?: number; n: number }>({ n: 0 })
  useEffect(() => {
    // This answer arrived now, and arriving is the last time the server was asked.
    const got = Date.now()
    let asked = got
    if (tries.current.at !== at) tries.current = { at, n: 0 }
    const look = (back: boolean) => {
      const t = Date.now()
      const now = age === undefined ? null : age + (t - got)
      // The server answers from its cache and fetches behind it: the first ask after five
      // minutes gets the old prices back and sets the fetch going, and the next gets the new
      // ones. So an answer older than EVERY is asked about again soon, twice at most: if
      // CoinMarketCap is down the same one keeps coming back, and this must not ask every
      // few seconds.
      const early = now !== null && now > EVERY && tries.current.n < 2 && t - asked >= AGAIN
      // Not while hidden, not offline (the request would fail, and the router answers a failed
      // one by loading the page afresh: an error page in place of prices that were only old),
      // and not under a card that is being dragged (flip-list.tsx is writing its price): the
      // next look gets it.
      const can = !document.hidden && navigator.onLine && !document.documentElement.hasAttribute('data-flipping')
      // Coming back to the page (a tab, or the app on a phone's home screen) asks at once:
      // whoever comes back has come to see the prices as they are now.
      if (can && (early || (back && t - asked >= BACK) || t - asked >= EVERY)) {
        if (early) tries.current.n++
        asked = t
        router.refresh()
        // Nothing is said yet: the answer is a moment away. A later look says it if not.
        return
      }
      setOld(now)
    }
    const tick = () => look(false)
    const back = () => look(true)
    const first = setTimeout(tick, 0)
    const soon = setTimeout(tick, AGAIN)
    const timer = setInterval(tick, LOOK)
    document.addEventListener('visibilitychange', back)
    // A page brought back whole from the browser's memory (back/forward, an app resumed).
    addEventListener('pageshow', back)
    addEventListener('online', back)
    return () => {
      clearTimeout(first)
      clearTimeout(soon)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', back)
      removeEventListener('pageshow', back)
      removeEventListener('online', back)
    }
  }, [router, at, age])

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
  const note = old === null ? null : stale(old)
  if (!note) return null
  // Under the header, inside the bar that stays at the top (page.tsx): in view wherever the
  // list is scrolled to. Amber, not the red of a falling price.
  return (
    <p role="status" className="rule-top mx-auto flex w-full max-w-xl items-center justify-center gap-2 px-4 py-1.5 font-mono text-[11px] leading-4 tracking-[0.02em] text-white/60">
      <span aria-hidden className="size-[5px] rounded-full bg-[#e0a23a]" />
      {note}
    </p>
  )
}
