'use client'

import Image from 'next/image'
import { useState, useSyncExternalStore } from 'react'

import { HIDDEN_KEY, HIDDEN_SHELF, HIDDEN_STYLE, hiddenCss, parseHidden } from '@/lib/hidden'

import { capyCatches, playCapy } from './capy-motion'

/** Fired on `window` when the set of hidden coins changes: the list's glass is told (flip-list.tsx). */
export const HIDDEN_EVENT = 'gripto:hidden'

// What is hidden now. Read from localStorage once; kept here as well, so that hiding still
// works for the visit in a browser that refuses to store anything (private windows, some).
let ids: number[] | null = null
const NONE: number[] = []

function getHidden(): number[] {
  if (ids) return ids
  try {
    ids = parseHidden(localStorage.getItem(HIDDEN_KEY))
  } catch {
    ids = []
  }
  return ids
}

// Write the rule that takes the cards out (the boot script in layout.tsx made the element if
// any coin was hidden when the page loaded).
function apply(list: number[]) {
  let style = document.getElementById(HIDDEN_STYLE)
  if (!style) {
    style = document.createElement('style')
    style.id = HIDDEN_STYLE
    document.head.appendChild(style)
  }
  style.textContent = hiddenCss(list)
}

function setHidden(list: number[]) {
  ids = list
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(list))
  } catch {
    // Not stored: hidden until the page is left.
  }
  apply(list)
  window.dispatchEvent(new Event(HIDDEN_EVENT))
}

/** Take a coin's card off the list (`id`: CoinMarketCap's). */
export function hide(id: number) {
  const now = getHidden()
  if (!now.includes(id)) setHidden([...now, id])
}

/** Put one back, if it was hidden. */
export function unhide(id: number) {
  const now = getHidden()
  if (now.includes(id)) setHidden(now.filter((n) => n !== id))
}

function subscribe(changed: () => void) {
  // Another tab of the site hid or showed something: follow it.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== HIDDEN_KEY && e.key !== null) return
    ids = null
    apply(getHidden())
    window.dispatchEvent(new Event(HIDDEN_EVENT))
  }
  window.addEventListener(HIDDEN_EVENT, changed)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(HIDDEN_EVENT, changed)
    window.removeEventListener('storage', onStorage)
  }
}

/**
 * Above the list, once a coin has been hidden: at rest only a count ("3 hidden"), so a
 * refresh does not show again what was put away. Under the pointer, or after a press on the
 * count (touch has no pointer to hover with), the hidden coins as a row of their logos. A
 * press on one puts it back in the list (the capy shows it on its head on the way: it is the
 * capy that catches a coin that is hidden), and "Show all", right after them, puts back the lot. Not shown until
 * a coin is hidden, and empty from the server, which does not know.
 */
export function HiddenShelf() {
  const hidden = useSyncExternalStore(subscribe, getHidden, () => NONE)
  const [open, setOpen] = useState(false)
  // Shown, and pressable, only while open or, on a wide screen, under the pointer: an unseen
  // logo must not take a press. Under 640px the line has room for these or for the list's
  // order, not both, so there they are out of the line altogether until the count is
  // pressed (the order then steps aside: page.tsx). Not on hover there, nor on focus: a
  // touch leaves both behind on the count after it is pressed shut, and the coins came up
  // under the order's chips.
  const shown = open
    ? 'opacity-100'
    : 'pointer-events-none opacity-0 max-sm:hidden sm:group-hover:pointer-events-auto sm:group-hover:opacity-100 sm:group-focus-within:pointer-events-auto sm:group-focus-within:opacity-100'
  const putBack = (id: number) => {
    capyCatches(id)
    unhide(id)
  }
  const putAll = () => {
    playCapy('toss')
    setHidden([])
  }
  return (
    // On the row above the list, at its left, with the list's order at its right (page.tsx):
    // one line, in the same type as those chips and dimmer, since it is not one of them. It
    // takes what room the chips leave. The row is 23px tall and this, with its 18px logos
    // and their rings, is 30px: it runs over by 3.5px above and below, and moves nothing.
    // Always in the page, and shown by the rule that hides the cards (hiddenCss): the room
    // for it is there before paint, and before this has the coins to draw.
    <div className={`${HIDDEN_SHELF} group hidden min-h-[30px] min-w-0 flex-1 items-center gap-3 pl-2`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="relative shrink-0 cursor-pointer font-mono text-[11px] leading-none tracking-[0.04em] text-white/35 transition-colors after:absolute after:-inset-x-2 after:-inset-y-3 focus-visible:outline-offset-4 aria-expanded:text-white/55 sm:group-hover:text-white/55"
      >
        {hidden.length} hidden
      </button>
      {/* A stack: each coin a little over the one before (4px of 18: more, and the grey ones ran
          together), ringed in the page's own colour so their
          edges stay apart. Small, grey and faint: hidden coins are not for looking at, and
          in colour the row was louder than the list. The one under the pointer gets its
          colour back. One line however many there are: it scrolls sideways when full.
          The padding is room for the ring and for a hovered coin to rise into. */}
      <ul className={`flex min-w-0 items-center overflow-x-auto py-1.5 pl-0.5 transition-opacity duration-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${shown}`}>
        {hidden.map((id) => {
          // The coin's card is still in the page, only not shown, and carries its name (coin-list.tsx).
          const name = document.querySelector<HTMLElement>(`li[data-id="${id}"]`)?.dataset.name
          return (
            <li key={id} className="kept relative -ml-1 shrink-0 first:ml-0 hover:z-10">
              <button
                type="button"
                onClick={() => putBack(id)}
                title={name ? `Show ${name}` : 'Show'}
                aria-label={name ? `Show ${name}` : 'Show hidden coin'}
                className="block cursor-pointer rounded-full bg-[#07080c] ring-2 ring-[#07080c] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-offset-2 [&>img]:opacity-35 [&>img]:grayscale [&>img]:transition-[opacity,filter] [&>img]:duration-150 hover:[&>img]:opacity-100 hover:[&>img]:grayscale-0"
              >
                <Image src={`https://s2.coinmarketcap.com/static/img/coins/64x64/${id}.png`} alt="" width={18} height={18} unoptimized className="size-[18px] rounded-full" />
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={putAll}
        // Right after the coins it puts back, not at the far end of the line (there it sat
        // against the list's order, and read as one of its chips). In the line's own type.
        className={`${shown} shrink-0 cursor-pointer font-mono text-[11px] leading-none tracking-[0.04em] text-white/45 underline decoration-white/20 decoration-1 underline-offset-[4px] transition-[color,opacity] duration-200 hover:text-white/90 focus-visible:outline-offset-4 hover:decoration-white/50`}
      >
        Show all
      </button>
    </div>
  )
}
