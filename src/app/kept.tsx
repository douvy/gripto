'use client'

import { useRouter } from 'next/navigation'

import { KEPT_COOKIE, keptCookie, parseKept, withKept, withMoved, withoutKept } from '@/lib/kept'

import { pageScale } from './scale'

// The kept coins as the browser has them now (see lib/kept.ts for why it is a cookie).
function read(): number[] {
  const pair = document.cookie.split('; ').find((c) => c.startsWith(`${KEPT_COOKIE}=`))
  return parseKept(pair?.slice(KEPT_COOKIE.length + 1))
}

function write(ids: number[]) {
  document.cookie = keptCookie(ids, window.location.protocol === 'https:')
}

/** Let a kept coin go (`id`: CoinMarketCap's). The page has to be asked for again to lose its card. */
export function unkeep(id: number) {
  write(withoutKept(read(), id))
}

/** Move a kept coin to where another is (a card dragged onto another, flip-list.tsx). The same goes: ask again. */
export function moveKept(id: number, to: number) {
  write(withMoved(read(), id, to))
}

/**
 * "Pin" (the page's word for keeping a coin), under a coin that search found: the coin stays
 * above the list from now on. `href`
 * is the page without `?coin=`: going there asks the server for the list again, and this time
 * the cookie has the coin, so its card comes back as a kept one, with nothing under it.
 */
export function Keep({ id, href }: { id: number; href: string }) {
  const router = useRouter()
  return (
    <button
      type="button"
      // Not shown while its card is open (globals.css): the open card has its own Pin.
      data-found-pin=""
      onClick={() => {
        write(withKept(read(), id))
        router.replace(href, { scroll: false })
      }}
      // The header's current chip (PeriodChips in coin-list.tsx), which goes down 1px under a press.
      className="relative cursor-pointer rounded-md border border-b-[2.5px] border-white/12 bg-white/6 px-2.5 py-1 text-white/90 transition-colors after:absolute after:-inset-x-0.5 after:-inset-y-2.5 hover:border-white/20 hover:bg-white/9 active:translate-y-px sm:after:hidden"
    >
      Pin
    </button>
  )
}

/**
 * Pin and Unpin, in an open card's last line (coin-list.tsx): any coin, one of the list
 * too. The server is asked for the list again, and the card comes back above the list, or
 * back where its rank has it. Kept from where it was found by search (`?coin=`), the page
 * goes to `href`, the one without that, as with Keep above.
 */
export function KeepToggle({ id, kept, href, className }: { id: number; kept: boolean; href: string; className: string }) {
  const router = useRouter()
  return (
    <button
      type="button"
      // `data-pin`: the P key is a press on this (keys.tsx).
      data-pin=""
      aria-keyshortcuts="P"
      aria-pressed={kept}
      className={className}
      onClick={(e) => {
        write(kept ? withoutKept(read(), id) : withKept(read(), id))
        if (new URLSearchParams(window.location.search).has('coin')) router.replace(href, { scroll: false })
        else router.refresh()
        // Unpinned, the page stays where it is.
        if (kept) return
        // A coin just pinned goes above the list, after the ones pinned before it: the page
        // goes there with it, to wherever that is, unless its card is already in view there.
        // The card is this same one, moved (still open), once the list is back from the
        // server (it is then `data-kept`): looked for each frame, for 3s.
        const li = e.currentTarget.closest('li')
        const follow = (tries: number) => {
          if (!li?.isConnected || tries > 180) return
          if (!li.hasAttribute('data-kept')) return void requestAnimationFrame(() => follow(tries + 1))
          // In screen px, as the card's box and the scroll are (scale.ts).
          const z = pageScale()
          const bar = (document.querySelector<HTMLElement>('.topbar')?.offsetHeight ?? 0) * z
          const box = li.getBoundingClientRect()
          if (box.top >= bar && box.bottom <= window.innerHeight) return
          const still = matchMedia('(prefers-reduced-motion: reduce)').matches
          window.scrollTo({ top: window.scrollY + box.top - bar - 16 * z, behavior: still ? 'auto' : 'smooth' })
        }
        follow(0)
      }}
    >
      {/* A pin: in outline, and filled once the coin is pinned. */}
      <svg viewBox="0 0 16 16" aria-hidden className="size-[13px]" fill={kept ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9.6 2.4l4 4-2.3.5-2 2 .2 3-1.2 1.2-5.4-5.4 1.2-1.2 3 .2 2-2z" />
        <path d="M5.6 10.4L2.5 13.5" />
      </svg>
      {kept ? 'Unpin' : 'Pin'}
    </button>
  )
}
