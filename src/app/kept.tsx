'use client'

import { useRouter } from 'next/navigation'

import { KEPT_COOKIE, keptCookie, parseKept, withKept, withMoved, withoutKept } from '@/lib/kept'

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
 * "Keep", under a coin that search found: the coin stays above the list from now on. `href`
 * is the page without `?coin=`: going there asks the server for the list again, and this time
 * the cookie has the coin, so its card comes back as a kept one, with nothing under it.
 */
export function Keep({ id, href }: { id: number; href: string }) {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={() => {
        write(withKept(read(), id))
        router.replace(href, { scroll: false })
      }}
      // The header's current chip (PeriodChips in coin-list.tsx), which goes down 1px under a press.
      className="relative cursor-pointer rounded-md border border-b-[2.5px] border-white/12 bg-white/6 px-2.5 py-1 text-white/90 transition-colors after:absolute after:-inset-x-0.5 after:-inset-y-2.5 hover:border-white/20 hover:bg-white/9 active:translate-y-px sm:after:hidden"
    >
      Keep
    </button>
  )
}
