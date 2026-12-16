'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type CSSProperties, startTransition, useLayoutEffect, useOptimistic, useRef, useState } from 'react'

import { pageBox } from './scale'

/**
 * The two rows of links that choose what the list shows: the period chips in the header
 * (PeriodNav) and the list's order under them (SortNav). coin-list.tsx says what each is
 * and why it looks as it does (PeriodChips, SortChips); this is how the mark on the chosen
 * one moves.
 *
 * One mark for a row, not one per link: it slides from the link that was chosen to the one
 * pressed and takes its width. The end that is going first sets off first and the other
 * end follows, so it reaches out to the new link and then lets go of the old one (`.slides`,
 * in globals.css). Each link used to wear its own mark, which could only go out on one and
 * come on at another.
 */

type Way = { href: string; word: string }

/**
 * The chosen link of a row, and which way its mark is going.
 *
 * What the list shows comes from the server, a moment after a press. The mark and the words
 * do not wait for it: `now` is the link pressed, at once, and then whatever the server says
 * (useOptimistic, with the navigation run inside the same transition). The links stay real
 * links: only a plain press comes through `onNavigate`, so one opened in a new tab moves
 * nothing here.
 */
function useChosen(at: number) {
  const router = useRouter()
  const [now, setNow] = useOptimistic(at)
  // `back`: the mark is going left, so its left end leads. Kept from the last move, and
  // worked out as the chosen link changes, in the same render as the mark's new place.
  const [was, setWas] = useState(now)
  const [back, setBack] = useState(false)
  if (was !== now) {
    setWas(now)
    setBack(now < was)
  }
  const go = (i: number, href: string) => (e: { preventDefault: () => void }) => {
    e.preventDefault()
    startTransition(() => {
      setNow(i)
      router.push(href, { scroll: false })
    })
  }
  return { now, back, go }
}

/**
 * The 1h / 24h / 7d / 1y chips. The mark is the key cap (a fill, an edge, a thicker bottom
 * edge), as one box behind the chips.
 *
 * The chips are set in a serif, each its own width, so the box is placed by measuring the
 * chosen chip. Until that has happened once (no script yet, or none at all) the chosen chip
 * wears the key cap itself, the same box in the same place: `data-live` on the <nav> hands
 * it over (globals.css).
 */
export function PeriodNav({ ways, at }: { ways: Way[]; at: number }) {
  const { now, back, go } = useChosen(at)
  const nav = useRef<HTMLElement>(null)
  const cap = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = nav.current
    const box = cap.current
    const chip = el?.querySelectorAll('a')[now]
    if (!el || !box || !chip) return
    const place = () => {
      // Not offsetLeft: that is a whole number, and the chips sit on parts of a pixel.
      // (In the page's px: they are written as the box's `left` and `right`.)
      const row = pageBox(el)
      const r = pageBox(chip)
      box.style.left = `${r.left - row.left}px`
      box.style.right = `${row.right - r.right}px`
    }
    // A new chip chosen: the box slides to it. (The first time it has no place to slide
    // from, and is simply there.)
    place()
    el.dataset.live = ''
    // The chips themselves moved (the font arrived, the window changed width): the box goes
    // with them at once. An observer's first report is of the size as it is: not a move.
    let first = true
    const seen = new ResizeObserver(() => {
      if (first) {
        first = false
        return
      }
      box.style.transition = 'none'
      place()
      void box.offsetWidth // the place is taken before the transition is given back
      box.style.transition = ''
    })
    seen.observe(el)
    return () => seen.disconnect()
  }, [now])

  return (
    <nav ref={nav} aria-label="Price change over" data-period-nav="" className="relative flex gap-1 font-serif text-[12px] font-medium tabular-nums max-[359px]:gap-0.5">
      <span ref={cap} aria-hidden="true" data-back={back ? '' : undefined} className="period-cap slides rounded-md border border-b-[2.5px] border-white/12 bg-white/6" />
      {ways.map(({ href, word }, i) => (
        <Link
          key={word}
          href={href}
          aria-current={i === now ? 'page' : undefined}
          // The digit that is a press on this chip (keys.tsx): 1 to 4.
          aria-keyshortcuts={String(i + 1)}
          // Switching the period must not jump the page back to the top.
          scroll={false}
          onNavigate={go(i, href)}
          // On a phone each takes a touch 10px above and below what is drawn (`after:`): 46px tall.
          // Under 360px the four are set closer (less padding, a smaller gap): at 320 they
          // pushed the search button onto the market total.
          className="relative rounded-md border border-b-[2.5px] border-transparent px-2 py-1 whitespace-nowrap text-white/45 transition-colors duration-150 max-[359px]:px-1 after:absolute after:-inset-x-0.5 after:-inset-y-2.5 hover:text-white/80 aria-[current]:text-white/90 sm:after:hidden"
        >
          {word}
        </Link>
      ))}
    </nav>
  )
}

/**
 * The list's order: plain words, and a thin line under the chosen one.
 *
 * The words are monospace, so the line is placed by counting letters, with nothing
 * measured: it is right before any script has run (`.sort-line`, in globals.css).
 */
export function SortNav({ ways, at }: { ways: Way[]; at: number }) {
  const { now, back, go } = useChosen(at)
  const letters = (words: Way[]) => words.reduce((n, w) => n + w.word.length, 0)
  const line = {
    '--k': now,
    '--before': letters(ways.slice(0, now)),
    '--rest': ways.length - 1 - now,
    '--after': letters(ways.slice(now + 1)),
  } as CSSProperties
  return (
    <nav
      aria-label="Sort the list by"
      className="relative flex shrink-0 gap-1 font-mono text-[11px] leading-none tracking-[0.04em] [--pad:8px] max-[359px]:[--pad:6px] max-sm:group-has-[[aria-expanded=true]]/bar:hidden"
    >
      {ways.map(({ href, word }, i) => (
        <Link
          key={word}
          href={href}
          aria-current={i === now ? 'true' : undefined}
          scroll={false}
          onNavigate={go(i, href)}
          className="relative px-(--pad) py-[5px] whitespace-nowrap text-white/50 transition-colors duration-150 after:absolute after:-inset-x-0.5 after:-inset-y-3 hover:text-white/85 aria-[current]:text-white/95 sm:after:-inset-y-1.5"
        >
          {word}
        </Link>
      ))}
      <span aria-hidden="true" data-back={back ? '' : undefined} className="sort-line slides" style={line} />
    </nav>
  )
}
