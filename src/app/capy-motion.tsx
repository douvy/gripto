'use client'

import { useEffect, useRef } from 'react'

// The capy's set pieces (globals.css, "The capy"). Each is a set of CSS animations keyed on
// `data-capy` on the logo's <svg>:
//   drop  the coin falls onto its head. Set in the markup, so it plays on page load with no script.
//   toss  it flips the coin up and catches it: a 1h / 24h / 7d chip was pressed.
//   land  the coin hops and comes down: a dragged card was let go (flip-list.tsx).
export type CapyMove = 'toss' | 'land'

let timer: ReturnType<typeof setTimeout> | undefined

/** Play a move on the header's capy, from its start, whatever it was doing. */
export function playCapy(move: CapyMove) {
  const svg = document.querySelector<SVGElement>('[data-capy-root]')
  if (!svg) return
  // Off, a forced style pass, then on: the same move twice in a row must start again.
  svg.removeAttribute('data-capy')
  void svg.getBoundingClientRect()
  svg.setAttribute('data-capy', move)
  // Taken off when the longest move is over, so nothing replays when styles are next recomputed.
  clearTimeout(timer)
  timer = setTimeout(() => svg.removeAttribute('data-capy'), 2000)
}

/**
 * Tosses the coin when the period is changed. The chips are server-rendered links, so this
 * listens for the press on the document: `data-period-nav` marks their <nav>. The chip
 * already showing does nothing, so it does not toss.
 */
export function CapyToss() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const chip = (e.target as Element).closest?.('[data-period-nav] a:not([aria-current])')
      if (chip) playCapy('toss')
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
  return null
}

/**
 * The coin on the capy's head is the coin search found, while one is shown above the list
 * (`id`: CoinMarketCap's, or null for none): its logo in place of the gold coin. Rendered
 * with the list, which knows. When the coin changes the capy tosses the one it has and
 * catches the new one; on page load there is no toss, the right coin drops.
 */
export function CapyCoin({ id }: { id: number | null }) {
  // The coin last shown; undefined before the first. (Not a "have I run" flag: in development
  // React runs an effect twice on mount, and the second run would toss on page load.)
  const shown = useRef<number | null | undefined>(undefined)
  useEffect(() => {
    const logo = document.querySelector<SVGImageElement>('[data-capy-logo]')
    if (!logo || shown.current === id) return
    const set = () => {
      if (id) logo.setAttribute('href', `https://s2.coinmarketcap.com/static/img/coins/64x64/${id}.png`)
      logo.style.display = id ? '' : 'none'
    }
    const first = shown.current === undefined
    shown.current = id
    if (first) return set()
    playCapy('toss')
    // Swapped 302ms into the toss, when the turning coin is edge-on (42% of capy-toss).
    const swap = setTimeout(set, 302)
    return () => clearTimeout(swap)
  }, [id])
  return null
}
