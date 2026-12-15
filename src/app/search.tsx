'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import { displayName, percent, price, rising } from '@/lib/format'
import { matched, search, type Hit } from '@/lib/search'

import { Arrow } from './arrow'
import { unhide } from './hidden'

/**
 * A key, where the page says what a key does: a small flat tag with a hairline, then the
 * words ("to move"). The key is the brighter of the two, and the words are read after it.
 * Nothing more to it than that: no depth, no lip. The tag beside the glass in the header
 * is the same tag, dimmer, since there it is a note on a button and not the thing said.
 * `cap`: which of the legend's keys it is, there (legend.tsx lights it by that name).
 */
export function Key({ children, cap }: { children: React.ReactNode; cap?: string }) {
  return <kbd data-cap={cap} className="flex h-5 min-w-5 items-center justify-center rounded-[3px] border border-white/10 bg-white/4 px-[5px] font-mono text-[11px] leading-none text-white/80">{children}</kbd>
}

/** An arrow on a key, drawn (as a letter each came from whichever font had it). `d`: its path. */
export function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden className="size-2.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  )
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
  // 'leaving': shut by the user, still on screen for the moment it takes to go.
  const [stage, setStage] = useState<'shut' | 'open' | 'leaving'>('shut')
  const [typed, setTyped] = useState('')
  const [coins, setCoins] = useState<Hit[] | 'failed' | null>(null)
  const [active, setActive] = useState(0)
  // Nothing typed yet in this opening: the rows arrive one after another (search-row). Not
  // again once the box has been typed in, or clearing it would set them all off again.
  const [fresh, setFresh] = useState(true)
  const apple = useSyncExternalStore(noStore, isApple, () => true)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const rows = useRef<HTMLDivElement>(null)
  const cap = useRef<HTMLSpanElement>(null)
  // Where the cap last was: which result, of which search.
  const capAt = useRef<{ i: number; q: string } | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  // When the coins held were fetched (ms): see the opening, below.
  const fetched = useRef(0)
  // Whether the press now under way began outside the box.
  const outside = useRef(false)

  // A new opening starts empty, even one that interrupts the last one's leaving.
  const show = () => {
    setTyped('')
    setActive(0)
    setFresh(true)
    setStage('open')
  }
  const close = () => setStage((s) => (s === 'open' ? 'leaving' : s))

  // ⌘K / Ctrl K anywhere; `/` when not typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      const slash = k === '/' && !(e.target as Element).closest('input, textarea, [contenteditable]')
      if (!slash && !(k === 'k' && (e.metaKey || e.ctrlKey))) return
      e.preventDefault()
      if (stage !== 'open') {
        setTyped('')
        setActive(0)
        setFresh(true)
        setStage('open')
      } else if (!slash) setStage('leaving')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stage])

  // Open: fetch the coins if there are none yet, or if the ones held are older than the
  // server keeps a price for (5 minutes: a page left open all day showed the morning's prices
  // in the box, under a list that had been kept fresh). The old ones stay until the new ones
  // land, and stay if they do not. And hold the page still under the box.
  useEffect(() => {
    if (stage !== 'open') return
    let gone = false
    const have = Array.isArray(coins)
    if (!have || Date.now() - fetched.current > 5 * 60_000) {
      fetch('/api/coins')
        .then((r) => (r.ok ? (r.json() as Promise<Hit[]>) : Promise.reject(new Error(String(r.status)))))
        .then(
          (all) => {
            if (gone) return
            fetched.current = Date.now()
            setCoins(all)
          },
          () => !gone && !have && setCoins('failed'),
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
  }, [stage])

  // Leaving: the page is the user's again at once (focus, scrolling: the effect above has let
  // go of it), and the box is taken away when it has faded (search-out in globals.css, 130ms),
  // or at once where motion is reduced and nothing fades.
  useEffect(() => {
    if (stage !== 'leaving') return
    // Back to the button that opens it: left alone, focus fell to the page, and the next Tab
    // started from the top. Without the focus ring, though (`data-quiet`, until focus leaves):
    // after Esc the browser drew it round the button, as if something there wanted attention.
    const button = trigger.current
    if (button) {
      button.dataset.quiet = ''
      button.addEventListener('blur', () => delete button.dataset.quiet, { once: true })
      button.focus()
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const gone = window.setTimeout(() => setStage('shut'), still ? 0 : 130)
    return () => window.clearTimeout(gone)
  }, [stage])

  // Keep the chosen result in sight as the arrows move it.
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const hits = Array.isArray(coins) ? search(coins, typed) : []
  // Two groups, each in the order search gave: the list's own coins, then the ones outside it.
  const groups = [
    { label: 'Top 100', hits: hits.filter((h) => h.rank <= 100) },
    { label: 'Outside the top 100', hits: hits.filter((h) => h.rank > 100) },
  ].filter((g) => g.hits.length)
  const flat = groups.flatMap((g) => g.hits)
  const q = typed.trim()
  const found = flat.length

  // The chosen result's cap (.search-cap in globals.css): one, for the whole list, put behind
  // the chosen row by its top and bottom edges. From a row beside it, it slides there (the
  // edge going first leads, the other follows: `data-back` says which). From further off, or
  // when the results under it are other results, it is simply there: a slide down a list
  // that has just changed would be a slide past coins that were never chosen.
  useLayoutEffect(() => {
    const box = cap.current
    const all = rows.current
    const row = all?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!box || !all || !row) {
      capAt.current = null
      return
    }
    const was = capAt.current
    const slides = was !== null && was.q === q && was.i !== active && Math.abs(was.i - active) <= 2
    capAt.current = { i: active, q }
    if (slides) box.toggleAttribute('data-back', active < was.i)
    else box.style.transition = 'none'
    box.style.top = `${row.offsetTop}px`
    box.style.bottom = `${all.offsetHeight - row.offsetTop - row.offsetHeight}px`
    if (!slides) {
      // Read, so the place is taken before the transition is given back.
      void box.offsetHeight
      box.style.transition = ''
    }
  }, [active, q, found, stage])

  const choose = (hit: Hit) => {
    close()
    // After the page can scroll again.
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
    // The box has one thing to focus, and Tab would take focus to the page behind it.
    else if (e.key === 'Tab') e.preventDefault()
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
        onClick={show}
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
      {stage !== 'shut' &&
        createPortal(
          // `data-glass-skip`: the cards' glass draws a picture of the page; not of this.
          <div
            data-glass-skip=""
            data-leaving={stage === 'leaving' ? '' : undefined}
            className="search-veil fixed inset-0 z-50 flex items-start justify-center bg-[#04050a]/65 px-3 pt-[9vh] backdrop-blur-[8px] sm:pt-[14vh]"
            // A press outside the box shuts it: when the press is over (the click), not when it
            // starts. Shut on the way down, the box was already going by the time the finger
            // lifted, and a phone gave the tap to the card that had been under it, which opened.
            // The press must have started outside too: a drag begun in the box (selecting
            // what is typed) and let go outside it is a click out here as well.
            onPointerDown={(e) => {
              outside.current = e.target === e.currentTarget
            }}
            onClick={(e) => e.target === e.currentTarget && outside.current && close()}
          >
            {/* The box is made of what the cards are (.search-box): their fill, their blue rising
                from the bottom edge, their corners. 16px corners, and the rows stand 8px in with
                8px corners of their own: one centre for both curves.
                One height from 640px, however many results: sized to them, its bottom edge and
                its row of keys went up and down with every letter typed. On a phone it is as
                tall as its results: the keyboard has the rest of the screen. */}
            <div role="dialog" aria-modal="true" aria-label="Search coins" onKeyDown={onKeyDown} className="search-in search-box flex max-h-[min(35rem,calc(100dvh-18vh))] w-full max-w-[560px] flex-col sm:h-[35rem] overflow-hidden rounded-2xl border border-white/10">
              {/* The glass stands in the results' column of logos, and what is typed begins where
                  their names do: one left edge down the box. */}
              <label className="relative block shrink-0 border-b border-white/8">
                <svg viewBox="0 0 16 16" aria-hidden className="pointer-events-none absolute top-1/2 left-6 size-4 -translate-y-1/2 text-white/40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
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
                    setFresh(false)
                  }}
                  placeholder="Search coins…"
                  aria-label="Search coins"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls="search-results"
                  aria-activedescendant={flat[active] ? `search-hit-${flat[active].id}` : undefined}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  enterKeyHint="search"
                  spellCheck={false}
                  className="h-14 w-full bg-transparent pr-16 pl-14 font-mono text-[16px] leading-none text-white/90 caret-[#e08a4a] outline-none placeholder:text-white/30"
                />
                {/* The way out, where it is looked for: the key to press, as a tag that can be
                    pressed too. On touch there is no such key, and it is a cross, with a
                    finger's width round it. Not a stop for Tab: Esc is the key. */}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Close search"
                  onClick={close}
                  className="group absolute top-1/2 right-4 flex -translate-y-1/2 cursor-pointer items-center text-white/45 after:absolute after:-inset-3 hover:text-white/85 [@media(pointer:fine)]:after:-inset-1.5"
                >
                  <kbd className="hidden h-5 items-center rounded-[4px] border border-white/10 bg-white/3 px-[5px] font-mono text-[11px] leading-none text-white/60 transition-colors group-hover:border-white/16 group-hover:text-white/90 [@media(pointer:fine)]:flex">esc</kbd>
                  <svg viewBox="0 0 16 16" aria-hidden className="size-4 [@media(pointer:fine)]:hidden" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="m4 4 8 8M12 4l-8 8" />
                  </svg>
                </button>
              </label>
              {/* `search-list`: the last rows in sight fade out at the bottom edge, and the bar
                  it scrolls by is a thin one (globals.css). `scroll-pt`: the height of the line
                  of labels, which a row brought into view by the arrows must be clear of. */}
              <div ref={list} id="search-results" role="listbox" aria-label="Coins" className="search-list min-h-0 flex-1 scroll-pt-10 scroll-pb-4 overflow-y-auto overscroll-contain">
                {/* What each column is, over its column (the rows' own widths and gaps), in the
                    box's mono caps. The change is the one that needs saying: it is over 24 hours
                    here whatever period the header is on. It stays as the rows go by under it
                    (`sticky`, in the list and not above it, so a scroll bar narrows both alike),
                    and they fade into it (the `after`: the box's fill, thinning out below).
                    Each of the three is moved right by the tracking after its last letter, which
                    stood it that much short of its column's right edge. */}
                <p aria-hidden className="sticky top-0 z-10 flex gap-3 bg-[#0f1016] px-5 pt-4 pb-1 font-mono text-[11px] leading-none tracking-[0.08em] whitespace-nowrap text-white/35 uppercase after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-2 after:bg-linear-to-b after:from-[#0f1016] after:to-transparent">
                  <span className="min-w-0 flex-1">Coin</span>
                  <span className="translate-x-[0.08em]">Price</span>
                  <span className="w-[60px] translate-x-[0.08em] text-right sm:w-[68px] max-[359px]:hidden">24h</span>
                  <span className="hidden w-10 translate-x-[0.08em] text-right sm:block">Rank</span>
                </p>
                {coins === null && <p className="px-5 pt-4 pb-3 font-mono text-[13px] text-white/35">Loading…</p>}
                {coins === 'failed' && <p className="px-5 pt-4 pb-3 font-mono text-[13px] text-white/45">Search is not loading right now.</p>}
                {Array.isArray(coins) && !flat.length && <p className="px-5 pt-4 pb-3 font-mono text-[13px] text-white/45">No coin by that name in the top 500.</p>}
                {/* `relative`: the cap is placed in this, so it goes with the rows as they scroll.
                    `pt-2`: the height of the fade under the labels, so the first row is clear of
                    it until the list is scrolled. */}
                <div ref={rows} className="relative pt-2 pb-4">
                  <span ref={cap} aria-hidden className="search-cap" hidden={!flat.length} />
                  {groups.map((g, gi) => (
                    <div key={g.label} role="group" aria-label={g.label} className={gi ? 'mt-3 border-t border-white/8' : ''}>
                      {/* The coins from outside the list are named as that, under a line, when the
                          list's own come before them. Alone they are not: the name stood under
                          the line of labels as a second one, and their rank says it. */}
                      {gi > 0 && <p aria-hidden className="px-5 pt-4 pb-2 font-mono text-[11px] leading-none tracking-[0.08em] text-white/35 uppercase">{g.label}</p>}
                      {g.hits.map((h) => {
                        const i = flat.indexOf(h)
                        const up = h.change === null || rising(h.change)
                        return (
                          <div
                            key={h.id}
                            id={`search-hit-${h.id}`}
                            role="option"
                            aria-selected={i === active}
                            onPointerMove={() => i !== active && setActive(i)}
                            onClick={() => choose(h)}
                            // `--n`: its place down the box, for the order the rows arrive in when
                            // the box opens (search-row).
                            style={{ '--n': Math.min(i, 12) } as React.CSSProperties}
                            className={`group/hit relative mx-2 flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 active:translate-y-px ${fresh ? 'search-row' : ''}`}
                          >
                            <Image src={`https://s2.coinmarketcap.com/static/img/coins/64x64/${h.id}.png`} alt="" width={24} height={24} unoptimized className="size-6 shrink-0 rounded-full" />
                            <span className="flex min-w-0 flex-1 items-start gap-2">
                              {/* With something typed, the name steps back and the letters that were typed stay
                                  white: why this coin is here. The same in the ticker. */}
                              <span className={`truncate font-sans text-[15px] leading-snug font-semibold ${q ? 'text-white/60' : 'text-white/90 group-aria-selected/hit:text-white'}`}>
                                <Lit text={displayName(h.name)} typed={q} on="text-white" />
                              </span>
                              {h.symbol.toUpperCase() !== displayName(h.name).toUpperCase() && (
                                <span className="mt-[4px] shrink-0 rounded-[3px] bg-[#5c74d6]/[0.17] shadow-[inset_0_0_0_1px_rgb(134_156_236/0.09)] px-[5px] font-mono text-[10px] leading-[13px] font-medium tracking-[0.07em] text-[#b7c3f0]">
                                  <Lit text={h.symbol} typed={q} on="text-white" />
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 font-sans text-[14px] text-white/80 tabular-nums group-aria-selected/hit:text-white">{price(h.price)}</span>
                            {/* Its change over 24 hours, as under a price on the list: the arrow,
                                the figure, the green or the red. In a column of its own width, so the
                                prices before it line up. Not under 360px: there it left a
                                letter or two of the name. */}
                            <span className={`w-[60px] shrink-0 text-right font-mono text-[12px] sm:w-[68px] max-[359px]:hidden tabular-nums opacity-[0.94] ${h.change === null ? 'text-white/45' : up ? 'text-[#14c94d]' : 'text-[#ff4a4d]'}`}>
                              {h.change !== null && <Arrow up={up} />}
                              {percent(h.change)}
                            </span>
                            {/* The rank: a dim figure in the box's mono, as on the list's rows, and
                                bare like theirs: the label over the column says what it is. Not on
                                a phone: the name, the price and the change are what there is room
                                for. */}
                            <span className="hidden w-10 shrink-0 text-right font-mono text-[11px] tracking-[0.02em] text-white/40 tabular-nums sm:block">{h.rank}</span>
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
              {/* The keys, where there is a keyboard. Esc is up beside what is typed. */}
              <div className="hidden h-10 shrink-0 items-center justify-between border-t border-white/8 px-4 font-mono text-[11px] text-white/45 [@media(pointer:fine)]:flex">
                <span className="flex items-center gap-2">
                  <span className="flex gap-1">
                    <Key>
                      <Glyph d="M6 10V2M2.5 5.5 6 2l3.5 3.5" />
                    </Key>
                    <Key>
                      <Glyph d="M6 2v8M2.5 6.5 6 10l3.5-3.5" />
                    </Key>
                  </span>
                  to move
                </span>
                <span className="flex items-center gap-2">
                  <Key>
                    <Glyph d="M10 2.5v3a2 2 0 0 1-2 2H2.5M5 5 2.5 7.5 5 10" />
                  </Key>
                  to open
                </span>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
