'use client'

import { useEffect } from 'react'

import { SETTLED, UP, dismay, tracker, xy } from './capy-act'
import { playCapy } from './capy-motion'

// The page for an address that is not there (not-found.tsx) has one card, and the capy comes
// up from behind its top edge to look at it. What it does there is the bad news it has for a
// list where every coin is down (capy-peek.tsx; the act is dismay() in capy-act.ts): as far
// as the ear, and a wait. The rest of the way. It looks. The brow goes, then the ear, then
// the head. The coin slides down its nose and falls behind the card. Here it has no header to
// go back to: it lifts its head, a coin drops onto it (the page-load drop), and it stays.
//
// The capy is in the page (not-found.tsx), under the foot of a box that ends at the card's
// top edge: out of sight until this moves it. With reduced motion it is not moved from
// here: the page's own styles have it up already, coin on its head.

// The act's times are written from the press that starts a look, a second before the copy
// starts up. Nothing is pressed here: it starts up this much sooner, 600ms after the page
// is ready.
const LEAD = -400

/** Puts the address that was asked for in the card, and plays the act. */
export function Lost() {
  useEffect(() => {
    // Where the cap is in a coin's card: the host and the path, as the browser has them.
    const path = document.querySelector('[data-lost-path]')
    if (path) path.textContent = window.location.host + window.location.pathname

    const capy = document.querySelector<SVGSVGElement>('[data-lost] [data-capy-root]')
    if (!capy || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const all = dismay(capy, tracker(LEAD), SETTLED, true)
    // Over: it is left where the act put it, and the act is taken off it, so the drop (and
    // the ear and the eye, which never stopped) are all that move it from here on.
    const timer = window.setTimeout(() => {
      capy.style.translate = xy(0, -UP)
      for (const a of all) a?.cancel()
      playCapy('drop')
    }, SETTLED + LEAD)
    return () => {
      clearTimeout(timer)
      for (const a of all) a?.cancel()
      capy.style.translate = ''
    }
  }, [])
  return null
}
