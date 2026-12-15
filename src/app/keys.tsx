'use client'

import { useEffect } from 'react'

import { cap, command, shuts, start, step } from '@/lib/keys'

import { UNDER, rest } from './flip-list'
import { legendDismiss, legendPress, legendShow, legendToggle } from './legend'

/**
 * The page from the keyboard (lib/keys.ts says which key is which):
 *
 *   J, K           the next row, the one before. The arrows too, once the keyboard is on a row.
 *   Enter, Space   open the row, or shut it (flip-list.tsx: the row is a button)
 *   Esc            shut the open row. With none open, take the keyboard off the row it is
 *                  on. With neither, put the legend of keys away.
 *   P              pin the coin, or unpin it
 *   H              hide it
 *   1 to 4         the header's period: 1H, 24H, 7D, 1Y
 *
 * Every key is a press on something that is already in the page: the row, its Pin, its
 * Hide, a period chip. So a key does nothing a pointer cannot, and each thing is done in
 * one place (flip-list.tsx, kept.tsx, slide-nav.tsx), not once for each way of asking.
 *
 * "The coin" for P and H is the row the keyboard is on (the lit card: globals.css) or, if it
 * is on none, the open one. With neither, nothing: a key never picks a coin for itself. And
 * never one that cannot be seen: if that coin has been scrolled out of the window, the
 * first press only brings it back, and the next one acts. A held H or P acts once
 * (lib/keys.ts).
 *
 * While the keyboard is moving through the list the pointer is still somewhere, usually on
 * a row, and the page scrolls under it. That row would look pointed at: a second lit card
 * beside the keyboard's, and one left lit when Esc takes the keyboard off. So from the
 * first J or K the pointer's hover is off (`data-keys` on the page: globals.css), until the
 * pointer is moved or pressed.
 *
 * The legend in the corner of a wide window says all of this (legend.tsx), and is told of
 * each press from here: it comes up when the keyboard is used and lights the key that was
 * pressed. Each control also names its key to a screen reader (`aria-keyshortcuts`), and
 * the README lists them.
 */
export function Keys() {
  useEffect(() => {
    const rows = () => Array.from(document.querySelectorAll<HTMLLIElement>('li[data-i]'))
    const rowOf = (li: HTMLElement | null | undefined) => li?.querySelector<HTMLElement>('[data-row]')
    // A hidden coin's row has no place on the page (as in flip-list.tsx).
    const shown = (all: HTMLLIElement[]) => all.map((li) => li.offsetParent !== null)

    // Put the keyboard on a row. The browser would scroll it into view from under the
    // header only as far as the window's top edge, which is behind the header: `reveal`.
    const focus = (li: HTMLElement | null | undefined) => rowOf(li)?.focus({ preventScroll: true })

    // Bring a row the keyboard has moved to into view, by the least scroll that does it: up
    // to where an opened row rests (`rest`), or down until its foot is UNDER px clear of the
    // window's. At once: a held key moves a row with every repeat, and a smooth scroll
    // would still be on its way to the last one.
    const reveal = (li: HTMLElement) => {
      const up = rest(li)
      const down = li.getBoundingClientRect().bottom + UNDER - window.innerHeight
      // A card taller than the window is shown from its top: never down past where it rests.
      const by = up < 0 ? up : down > 0 ? Math.min(down, up) : 0
      if (by) window.scrollBy({ top: by, behavior: 'instant' })
    }

    // Whether any of a coin's card is in the window, under the header.
    const seen = (li: HTMLElement) => {
      const r = li.getBoundingClientRect()
      return r.bottom > (document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0) && r.top < window.innerHeight
    }

    // The keyboard has the list (`data-keys`): until the pointer moves or is pressed. A
    // page scrolling under a pointer that is still can be told as a move, at the place the
    // pointer already was: only a move to somewhere else counts.
    const root = document.documentElement
    let at: { x: number; y: number } | null = null
    const onPointer = (e: PointerEvent) => {
      if (e.type === 'pointermove' && (!at || (at.x === e.screenX && at.y === e.screenY))) {
        at = { x: e.screenX, y: e.screenY }
        return
      }
      root.removeAttribute('data-keys')
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
    }
    const keyed = () => {
      if (root.hasAttribute('data-keys')) return
      root.setAttribute('data-keys', '')
      at = null
      window.addEventListener('pointermove', onPointer)
      window.addEventListener('pointerdown', onPointer)
    }

    const onKey = (e: KeyboardEvent) => {
      // Typed into a field, the keys are letters. Under the search box (a modal dialog,
      // search.tsx) the page is not there to be worked.
      if (e.isComposing) return
      if ((e.target as Element).closest('input, textarea, select, [contenteditable]') || document.querySelector('[aria-modal="true"]')) return
      const active = document.activeElement
      // The row the keyboard is on: the one that is lit. Not one that merely holds the
      // focus without showing it, as a control in a card does after a pointer's press.
      const focused = (active?.matches(':focus-visible') && active.closest<HTMLLIElement>('li[data-i]')) || null

      // The legend first. It shows what was pressed whether or not the press is this
      // file's to act on: Enter on a row is the row's own, and the row has dealt with it
      // (and said so: `defaultPrevented`) before it gets here.
      const lit = cap(e, active?.matches('[data-row]') ? 'row' : focused ? 'card' : null, document.querySelectorAll('[data-period-nav] a').length)
      if (lit === 'help') return legendToggle()
      if (lit === 'stir') legendShow()
      else if (lit) legendPress(lit)

      if (e.defaultPrevented) return
      const c = command(e, focused !== null)
      if (!c) return
      const opened = document.querySelector<HTMLLIElement>('li[data-open]')
      const li = focused ?? opened

      switch (c.do) {
        case 'move': {
          e.preventDefault() // an arrow would scroll the page as well
          const all = rows()
          const edge = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0
          // From the row it is on. On none, the first press lands on the first row in view.
          const to = li ? step(shown(all), all.indexOf(li), c.by) : start(all.map((row) => (row.offsetParent ? row.getBoundingClientRect().top : null)), edge)
          if (to === null) return
          keyed()
          focus(all[to])
          return reveal(all[to])
        }
        case 'period': {
          const chip = document.querySelectorAll<HTMLElement>('[data-period-nav] a')[c.at]
          // Not the chip that is already chosen: its press would ask for the same list again.
          if (chip && !chip.hasAttribute('aria-current')) chip.click()
          return
        }
        case 'pin':
          if (!li) return
          if (!seen(li)) return reveal(li)
          return li.querySelector<HTMLElement>('[data-pin]')?.click()
        case 'hide': {
          if (!li) return
          if (!seen(li)) return reveal(li)
          const all = rows()
          const at = all.indexOf(li)
          const next = step(shown(all), at, 1) ?? step(shown(all), at, -1)
          li.querySelector<HTMLElement>('[data-hide]')?.click()
          // The keyboard goes on to the next row (the one before, from the last), so H again
          // hides that one. Only if this one went: the list lets one card go at a time, and
          // marks it (flip-list.tsx, `dismiss`). And only if the keyboard was on it.
          if (focused && li.hasAttribute('data-away') && next !== null) focus(all[next])
          return
        }
        case 'shut': {
          // One Esc does one thing (lib/keys.ts, `shuts`).
          const what = shuts(opened !== null, focused !== null)
          if (what === 'legend') return legendDismiss()
          // Off the row: no card is lit, and the next J starts from the first row in view.
          if (what === 'row') return (active as HTMLElement).blur()
          if (!opened) return
          // A press on the open row shuts it. A pointer's press takes the focus off the row
          // (it would leave a ring there); the keyboard's stays on the row it was on or in.
          const inside = opened.contains(document.activeElement)
          rowOf(opened)?.click()
          if (inside) focus(opened)
        }
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
      root.removeAttribute('data-keys')
    }
  }, [])
  return null
}
