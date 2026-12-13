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
 * capy that catches a coin that is hidden), and "Show all" puts back the lot. Not shown until
 * a coin is hidden, and empty from the server, which does not know.
 */
export function HiddenShelf() {
  const hidden = useSyncExternalStore(subscribe, getHidden, () => NONE)
  const [open, setOpen] = useState(false)
  // Shown, and pressable, only while open or under the pointer: an unseen logo must not
  // take a press.
  const shown = open
    ? 'opacity-100'
    : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100'
  const putBack = (id: number) => {
    capyCatches(id)
    unhide(id)
  }
  const putAll = () => {
    playCapy('toss')
    setHidden([])
  }
  return (
    // Pulled in (-mt, -mb): the logos are 18px in a 30px row, so the gaps as seen (to the count, which is
    // all that shows at rest) are about 15px under the header and 15px over the list, a little more than the
    // 13px between cards, on a phone and on a wide screen (the page's top padding differs, so -mt does).
    // Always in the page, and shown by the rule that hides the cards (hiddenCss): the room
    // for it is there before paint, and before this has the coins to draw.
    <div className={`${HIDDEN_SHELF} group -mt-4 -mb-4 hidden min-h-[30px] items-center gap-3 px-1 sm:-mt-5`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="shrink-0 cursor-pointer font-mono text-[10px] tracking-[0.08em] text-white/30 uppercase transition-colors group-hover:text-white/45"
      >
        {hidden.length} hidden
      </button>
      {/* A stack: each coin a little over the one before (4px of 18: more, and the grey ones ran
          together), ringed in the page's own colour so their
          edges stay apart. Small, grey and faint: hidden coins are not for looking at, and
          in colour the row was louder than the list. The one under the pointer gets its
          colour back. One line however many there are: it scrolls sideways when full.
          The padding is room for the ring and for a hovered coin to rise into. */}
      <ul className={`flex min-w-0 flex-1 items-center overflow-x-auto py-1.5 pl-0.5 transition-opacity duration-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${shown}`}>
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
                className="block cursor-pointer rounded-full bg-[#07080c] ring-2 ring-[#07080c] transition-transform duration-150 hover:-translate-y-0.5 [&>img]:opacity-35 [&>img]:grayscale [&>img]:transition-[opacity,filter] [&>img]:duration-150 hover:[&>img]:opacity-100 hover:[&>img]:grayscale-0"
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
        className={`${shown} shrink-0 cursor-pointer font-serif text-[12px] font-medium text-white/45 underline decoration-white/25 decoration-1 underline-offset-[5px] transition-[color,opacity] duration-200 hover:text-white/80 hover:decoration-white/50`}
      >
        Show all
      </button>
    </div>
  )
}
