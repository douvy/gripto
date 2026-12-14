'use client'

import { useEffect } from 'react'

// The capy's set pieces (globals.css, "The capy"). Each is a set of CSS animations keyed on
// `data-capy` on the logo's <svg>:
//   drop  the coin falls onto its head. Set in the markup, so it plays on page load with no script.
//         And again when the capy comes back from a look without its coin (capy-peek.tsx).
//   toss  it flips the coin up and catches it: a 1h / 24h / 7d chip was pressed.
//   land  the coin hops and comes down: a dragged card was let go (flip-list.tsx).
export type CapyMove = 'drop' | 'toss' | 'land'

let timer: ReturnType<typeof setTimeout> | undefined

/** Play a move on the header's capy, from its start, whatever it was doing. */
export function playCapy(move: CapyMove) {
  const svg = document.querySelector<SVGElement>('[data-capy-root]')
  if (!svg) return
  // Off, a forced style pass, then on: the same move twice in a row must start again.
  svg.removeAttribute('data-capy')
  void svg.getBoundingClientRect()
  svg.setAttribute('data-capy', move)
  // A coin it brought home from a look (capyBrings) is kept only until the coin next moves:
  // it is put away as the coin turns edge-on, or, in a hop, at its top.
  if (brought !== null) {
    brought = null
    held = caught ?? opened ?? found
    const id = held
    clearTimeout(swap)
    swap = setTimeout(() => wear(id), 302)
  }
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
    // On the way down (capture): the chips mark the pressed one as showing in their own
    // handler (slide-nav.tsx), so on the way back up every press would look like one on
    // the chip already showing.
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
  return null
}

// The coin on the capy's head. Gold, unless a coin has a claim on it: one it has just caught
// (a coin hidden from the list, or handed back to it: hidden.tsx), the row that is open
// (flip-list.tsx), or else the coin search found, shown above the list (CapyCoin). Then it is
// that coin's logo, laid over the gold one. When it changes the capy tosses the coin it has
// and catches the new one.
let found: number | null = null
let opened: number | null = null
let caught: number | null = null
let pocket: ReturnType<typeof setTimeout> | undefined
let brought: number | null = null // the winner it came home with (capyBrings): the last claim
let held: number | null | undefined // what the coin is now; undefined before the first
let swap: ReturnType<typeof setTimeout> | undefined

/** Puts a coin's logo on the coin, or with null takes it off: gold again. */
function wear(id: number | null) {
  const logo = document.querySelector<SVGImageElement>('[data-capy-logo]')
  if (!logo) return
  if (id) logo.setAttribute('href', `https://s2.coinmarketcap.com/static/img/coins/64x64/${id}.png`)
  logo.style.display = id ? '' : 'none'
}

function hold() {
  const id = caught ?? opened ?? found ?? brought
  if (id === held) return
  const first = held === undefined
  held = id
  clearTimeout(swap)
  // On page load there is no toss: the right coin drops.
  if (first) return wear(id)
  playCapy('toss')
  // Swapped 302ms into the toss, when the turning coin is edge-on (42% of capy-toss).
  swap = setTimeout(() => wear(id), 302)
}

/**
 * The capy comes home from a look with the winner's coin on its head (capy-peek.tsx), and
 * keeps it until the coin next changes or is tossed. No toss: it is out of sight when it
 * takes it. A coin with a stronger claim (an open row, a found coin) stays.
 */
export function capyBrings(id: number) {
  if ((caught ?? opened ?? found) !== null) return
  brought = held = id
  clearTimeout(swap)
  wear(id)
}

/**
 * A coin went to the capy, or came back from it: it is the coin on its head for a moment
 * (CATCH ms), then put away.
 */
const CATCH = 1500
export function capyCatches(id: number) {
  caught = id
  hold()
  clearTimeout(pocket)
  pocket = setTimeout(() => {
    caught = null
    hold()
  }, CATCH)
}

/** A row was opened (its coin's CoinMarketCap id), or the open one was shut (null). */
export function capyHolds(id: number | null) {
  opened = id
  hold()
}

/**
 * Tells the capy which coin search found (`id`: CoinMarketCap's, or null for none). Rendered
 * with the list, which knows.
 */
export function CapyCoin({ id }: { id: number | null }) {
  useEffect(() => {
    found = id
    hold()
  }, [id])
  return null
}
