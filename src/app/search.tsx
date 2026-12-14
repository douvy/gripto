'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import { displayName, price } from '@/lib/format'
import { matched, search, type Hit } from '@/lib/search'

import { unhide } from './hidden'

/** A key, as a small hairline box. */
function Key({ children }: { children: string }) {
  return <kbd className="rounded-[4px] border border-white/10 bg-white/4 px-1.5 py-0.5 font-mono text-[11px] leading-none text-white/60">{children}</kbd>
}

/** A piece of a result, with the letters that were typed lit in it (`on`), if they are there. */
function Lit({ text, typed, on }: { text: string; typed: string; on: string }) {
  const at = matched(text, typed)
  if (!at) return text
  return (
    <>
      {text.slice(0, at[0])}
      <span className={on}>{text.slice(at[0], at[1])}</span>
      {text.slice(at[1])}
    </>
  )
}

// The modifier of the shortcut: ⌘ on Apple's machines, Ctrl elsewhere. Read from the browser,
// so the server (which cannot know) and the first paint say ⌘.
const noStore = () => () => {}
const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform)

/** Bring a coin's card into view and open it. False if the list has no such card (yet). */
function reveal(id: number, top = false): boolean {
  const li = document.querySelector<HTMLElement>(`li[data-id="${id}"]`)
  if (!li) return false
  // A coin thrown off the list is asked for by name: it is back.
  unhide(id)
  if (top) window.scrollTo({ top: 0, behavior: 'smooth' })
  else li.scrollIntoView({ block: 'center', behavior: 'smooth' })
  // The list opens a row on a click of it (flip-list.tsx).
  if (!li.hasAttribute('data-open')) li.querySelector<HTMLElement>('[data-row]')?.click()
  return true
}

/**
 * Search: a button in the header (and ⌘K / Ctrl K, or /) that opens a box over the page to
 * find a coin by name or ticker, among the top 100 and on to CoinMarketCap's rank 500.
 *
 * The coins come from /api/coins, fetched once when the box first opens; matching is done
 * here (lib/search.ts), so typing makes no requests. Choosing a coin of the list scrolls to
 * its card and opens it. Choosing one from outside it puts `?coin=<id>` in the address: the
 * server then sends the list with that coin as a card above it (coin-list.tsx).
 */
export function Search() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [coins, setCoins] = useState<Hit[] | 'failed' | null>(null)
  const [active, setActive] = useState(0)
  const apple = useSyncExternalStore(noStore, isApple, () => true)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  // ⌘K / Ctrl K anywhere; `/` when not typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      } else if (k === '/' && !(e.target as Element).closest('input, textarea, [contenteditable]')) {
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Open: fetch the coins if there are none yet, and hold the page still under the box.
  useEffect(() => {
    if (!open) return
    let gone = false
    if (!Array.isArray(coins)) {
      fetch('/api/coins')
        .then((r) => (r.ok ? (r.json() as Promise<Hit[]>) : Promise.reject(new Error(String(r.status)))))
        .then(
          (all) => !gone && setCoins(all),
          () => !gone && setCoins('failed'),
        )
    }
    document.documentElement.style.overflow = 'hidden'
    input.current?.focus()
    return () => {
      gone = true
      document.documentElement.style.overflow = ''
    }
    // `coins` is read once per opening: a fetch that lands must not start another.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Keep the chosen result in sight as the arrows move it.
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const close = () => {
    setOpen(false)
    setTyped('')
    setActive(0)
    // Back to the button that opens it: left alone, focus fell to the page, and the next Tab
    // started from the top. Without the focus ring, though (`data-quiet`, until focus leaves):
    // after Esc the browser drew it round the button, as if something there wanted attention.
    const button = trigger.current
    if (!button) return
    button.dataset.quiet = ''
    button.addEventListener('blur', () => delete button.dataset.quiet, { once: true })
    button.focus()
  }

  const hits = Array.isArray(coins) ? search(coins, typed) : []
  // Two groups, each in the order search gave: the list's own coins, then the ones outside it.
  const groups = [
    { label: 'Top 100', hits: hits.filter((h) => h.rank <= 100) },
    { label: 'Outside the top 100', hits: hits.filter((h) => h.rank > 100) },
  ].filter((g) => g.hits.length)
  const flat = groups.flatMap((g) => g.hits)
  const q = typed.trim()

  const choose = (hit: Hit) => {
    close()
    // After the box is gone and the page can scroll again.
    requestAnimationFrame(() => {
      if (reveal(hit.id)) return
      // Not a card of the list: ask the server for it, then open it when it has arrived.
      const query = new URLSearchParams(window.location.search)
      query.set('coin', String(hit.id))
      router.push(`/?${query}`, { scroll: false })
      let tries = 0
      const wait = window.setInterval(() => {
        if (reveal(hit.id, true) || ++tries > 80) window.clearInterval(wait)
      }, 100)
    })
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') close()
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (flat.length) setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : flat.length - 1)) % flat.length)
    } else if (e.key === 'Enter' && flat[active]) {
      // Closing puts focus back on the button that opens the box, while Return is still going
      // down: left to go on, the same press then pressed that button, and the box opened again.
      e.preventDefault()
      choose(flat[active])
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label="Search coins"
        onClick={() => setOpen(true)}
        // On touch it is the glass alone, and takes a press 8px beyond what is drawn: 44px, a
        // finger's width.
        // Where there is a keyboard it is the glass and the shortcut, and no box of its own:
        // it was cut like the current period chip beside it, and the header had the same
        // key cap twice. Only the keys are boxed, small, as a tag. The control shows itself
        // when the pointer is on it: a soft fill behind both, and both brighten. It gives a
        // pixel when pressed.
        // As tall as the period chips (29px), so the fill lines up with theirs.
        // `my-1.5`: the 12px the button's padding used to add, so the header is no shorter.
        className="group relative flex cursor-pointer items-center gap-2 rounded-md p-1.5 text-white/45 transition-colors data-quiet:outline-none after:absolute after:-inset-2 hover:text-white/85 [@media(pointer:fine)]:my-1.5 [@media(pointer:fine)]:h-[29px] [@media(pointer:fine)]:py-0 [@media(pointer:fine)]:pr-[5px] [@media(pointer:fine)]:pl-2 [@media(pointer:fine)]:text-white/50 [@media(pointer:fine)]:after:hidden [@media(pointer:fine)]:hover:bg-white/6 [@media(pointer:fine)]:active:translate-y-px"
      >
        <svg viewBox="0 0 16 16" aria-hidden className="size-4 [@media(pointer:fine)]:size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <circle cx="7" cy="7" r="4.6" />
          <path d="M10.5 10.5 14 14" />
        </svg>
        {/* The shortcut, where there is a keyboard: a tag, an edge and a faint fill of one
            white, with the keys in mono. The command key is drawn, not a letter: as a letter
            it came from whichever font the system had, a different weight on each. */}
        <kbd className="hidden h-5 items-center gap-[3px] rounded-[4px] border border-white/10 bg-white/3 px-[5px] font-mono text-[11px] leading-none text-white/60 transition-colors group-hover:border-white/16 group-hover:text-white/90 [@media(pointer:fine)]:flex">
          {apple ? (
            <svg viewBox="0 0 24 24" aria-label="Command" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />
            </svg>
          ) : (
            <span>Ctrl</span>
          )}
          <span>K</span>
        </kbd>
      </button>
      {open &&
        createPortal(
          // `data-glass-skip`: the cards' glass draws a picture of the page; not of this.
          <div data-glass-skip="" className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-3 pt-[9vh] backdrop-blur-[6px] sm:pt-[14vh]" onPointerDown={(e) => e.target === e.currentTarget && close()}>
            <div role="dialog" aria-modal="true" aria-label="Search coins" onKeyDown={onKeyDown} className="search-in flex max-h-[min(34rem,calc(100dvh-18vh))] w-full max-w-[560px] flex-col overflow-hidden rounded-lg border border-white/10 bg-[#0e0f14] shadow-[inset_0_1px_0_0_rgb(255_255_255/0.04),0_2px_6px_rgb(0_0_0/0.4),0_24px_80px_rgb(0_0_0/0.6)]">
              {/* The glass stands in the results' column of logos, and what is typed begins where
                  their names do: one left edge down the box. */}
              <label className="relative block shrink-0 border-b border-white/8">
                <svg viewBox="0 0 16 16" aria-hidden className="pointer-events-none absolute top-1/2 left-[23px] size-4 -translate-y-1/2 text-white/35" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <circle cx="7" cy="7" r="4.6" />
                  <path d="M10.5 10.5 14 14" />
                </svg>
                {/* 16px: a smaller input makes an iPhone zoom the page in on focus. */}
                <input
                  ref={input}
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value)
                    setActive(0)
                  }}
                  placeholder="Search coins…"
                  aria-label="Search coins"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls="search-results"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  enterKeyHint="search"
                  spellCheck={false}
                  className="w-full bg-transparent py-4 pr-5 pl-[54px] font-mono text-[16px] leading-none text-white/90 caret-[#e08a4a] outline-none placeholder:text-white/30"
                />
              </label>
              <div ref={list} id="search-results" role="listbox" aria-label="Coins" className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
                {coins === null && <p className="px-5 py-4 font-mono text-[13px] text-white/35">Loading…</p>}
                {coins === 'failed' && <p className="px-5 py-4 font-mono text-[13px] text-white/45">Search is not loading right now.</p>}
                {Array.isArray(coins) && !flat.length && <p className="px-5 py-4 font-mono text-[13px] text-white/45">No coin by that name in the top 500.</p>}
                {groups.map((g, gi) => (
                  <div key={g.label} className={gi ? 'mt-2 border-t border-white/8' : ''}>
                    <p className="px-5 pt-3.5 pb-1.5 font-mono text-[11px] leading-none tracking-[0.08em] text-white/35 uppercase">{g.label}</p>
                    {g.hits.map((h) => {
                      const i = flat.indexOf(h)
                      return (
                        <div
                          key={h.id}
                          role="option"
                          aria-selected={i === active}
                          onPointerMove={() => i !== active && setActive(i)}
                          onClick={() => choose(h)}
                          className="mx-2 flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 aria-selected:bg-white/6"
                        >
                          <Image src={`https://s2.coinmarketcap.com/static/img/coins/64x64/${h.id}.png`} alt="" width={22} height={22} unoptimized className="size-[22px] shrink-0 rounded-full" />
                          <span className="flex min-w-0 flex-1 items-start gap-2">
                            {/* With something typed, the name steps back and the letters that were typed stay
                                white: why this coin is here. The same in the ticker. */}
                            <span className={`truncate font-sans text-[15px] leading-snug font-semibold ${q ? 'text-white/60' : 'text-white/90'}`}>
                              <Lit text={displayName(h.name)} typed={q} on="text-white" />
                            </span>
                            {h.symbol.toUpperCase() !== displayName(h.name).toUpperCase() && (
                              <span className="mt-[4px] shrink-0 rounded-[3px] bg-[#5c74d6]/[0.17] shadow-[inset_0_0_0_1px_rgb(134_156_236/0.09)] px-[5px] font-mono text-[10px] leading-[13px] font-medium tracking-[0.07em] text-[#b7c3f0]">
                                <Lit text={h.symbol} typed={q} on="text-white" />
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 font-sans text-[14px] text-white/75 tabular-nums">{price(h.price)}</span>
                          {/* The rank: a dim figure in the box's mono, as on the list's rows, in a column
                              of its own width so the prices before it line up. Not a tag: the ticker
                              is the row's one tag. */}
                          <span className="w-10 shrink-0 text-right font-mono text-[11px] tracking-[0.02em] text-white/40 tabular-nums">#{h.rank}</span>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
              {/* The keys, where there is a keyboard. */}
              <div className="hidden shrink-0 items-center gap-3 border-t border-white/8 bg-white/[0.02] px-4 py-2.5 font-mono text-[12px] text-white/45 [@media(pointer:fine)]:flex">
                <span className="mr-auto flex items-center gap-2">
                  <span className="flex gap-1">
                    <Key>↑</Key>
                    <Key>↓</Key>
                  </span>
                  to move
                </span>
                <span className="flex items-center gap-2">
                  <Key>esc</Key> to dismiss
                </span>
                <span className="h-4 w-px bg-white/10" />
                <span className="flex items-center gap-2">
                  <Key>return</Key> to open
                </span>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
