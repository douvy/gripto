'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

import { LIGHT } from '@/components/liquid-glass/engine'
import { followGlass } from '@/components/liquid-glass/glass-layer'
import { flipPrice, multiple } from '@/lib/flip'
import { least } from '@/lib/keys'
import { prices, undone } from '@/lib/chart'
import { away, brief, cap, percent, price, rising } from '@/lib/format'
import { BACK, DEG_PER_PX, at, plan, speed } from '@/lib/spin'

import { capyCatches, capyHolds, playCapy } from './capy-motion'
import { type Reading, drawSpark } from './card-spark'
import { HIDDEN_EVENT, hide } from './hidden'
import { moveKept, unkeep } from './kept'
import { pageBox, pageScale } from './scale'
import { lineNow, priced, sparkPoints, yearChange, yearStanding } from './spark'

export type FlipCoin = {
  symbol: string
  price: number
  cap: number
  /** Its price is tied to a dollar or to gold: a drag changes its cap, not its price. */
  pegged: boolean
  /** The change a shut row shows: what it is over ("24h"), and the percent. */
  home: [string, number | null]
  /** The percent change over each chart span the list has a figure for. */
  changes: Record<string, number | null>
}

// The chart spans' names on the page, for the word beside a row's change.
const SPANS: Record<string, string> = { '1d': '24H', '7d': '7D', '30d': '1M', '1y': '1Y' }

// The glass kit lays white over a glass where it is pressed: 16% on a dark page, a grey patch
// across a third of a card. Turned down to a just-visible lift. It is the kit's own setting
// (read every frame), set here so that the kit's files stay as they came.
LIGHT.strengthDark = 0.035

// The gap left between the header and a row that has just been opened, or that the keyboard
// has moved to (keys.tsx).
export const UNDER = 16
// And between the header and the list's line of words, when that line is what is over the
// row: the gap it has at the top of the page (page.tsx).
const LINE = 10

/**
 * The list's line of words (ListBar, coin-list.tsx), if it is what is over this row, with no
 * card between them: a row of the list under the pinned coins, or, for the first row on
 * the page, the line over the list.
 */
function lineOver(li: HTMLElement): HTMLElement | null {
  let over = li.previousElementSibling as HTMLElement | null
  // A hidden coin's row has no place on the page.
  while (over && !over.offsetParent) over = over.previousElementSibling as HTMLElement | null
  // (A card has no such line in it. With coins pinned the one over the list is not shown.)
  const line = (over ?? document).querySelector<HTMLElement>('[data-list-bar]')
  return line?.offsetParent ? line : null
}

/**
 * How far down the page has to go (px) for a row to sit just under the header: UNDER px
 * clear of it. A row with the list's line of words over it brings the line too, whole, and
 * is as far under the header as it is at the top of the page: at UNDER the header covered
 * the words and left the line under the chosen one showing, a 2px dash on its own.
 */
export function rest(li: HTMLElement): number {
  // In screen px, as the scroll is: the header's height and the gap are the page's (scale.ts).
  const z = pageScale()
  const bar = (document.querySelector<HTMLElement>('.topbar')?.offsetHeight ?? 0) * z
  const line = lineOver(li)
  return (line ?? li).getBoundingClientRect().top - bar - (line ? LINE : UNDER) * z
}

// A pinned coin's card is slim while it is shut and a card like any other once it is opened
// (globals.css, `li[data-kept]`), so the parts of its top line are in other places then.
// These are the parts, and `placed` is how each gets to its new place: slid, not swapped.
const PARTS = '[data-coin], [data-lines], [data-flip-price]'
const SETTLE = { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }

/**
 * Notes where the parts of a card's top line are, and gives back what to call once the card
 * has been opened or shut: each part then goes to its new place from where it was. Places
 * are within the card, which may itself be on the move (a card over it shutting). The logo
 * and the name are held by their left edge and the price by its right, the edges they are
 * set against; the logo, a different size shut, grows or shrinks as it goes. The change is
 * before the price shut and under it open, and would have to go round it: it comes in where
 * it now is instead, a little after the rest have set off.
 */
function placed(li: HTMLElement): () => void {
  const read = () => {
    const card = pageBox(li)
    return Array.from(li.querySelectorAll<HTMLElement>(PARTS), (el) => {
      const box = pageBox(el)
      return { el, x: (el.matches('[data-flip-price]') ? box.right : box.left) - card.left, y: box.top + box.height / 2 - card.top, size: el.matches('[data-coin]') ? box.width : 1 }
    })
  }
  const was = read()
  // Open, the card stands out of its panel with the list's gap over and under it
  // (globals.css): margins, which come and go with the card's height, at its pace.
  const { marginTop, marginBottom } = getComputedStyle(li)
  return () => {
    li.animate([{ marginTop, marginBottom }, {}], { duration: li.hasAttribute('data-open') ? 280 : 200, easing: SETTLE.easing })
    read().forEach(({ el, x, y, size }, i) => {
      const from = `translate(${was[i].x - x}px, ${was[i].y - y}px) scale(${was[i].size / size})`
      el.animate([{ transform: from }, { transform: 'none' }], SETTLE)
    })
    li.querySelector('[data-flip-note]')?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, {}], SETTLE)
  }
}

/**
 * A card that is given a new place in the page (a pinned coin dragged into a new order) is
 * taken out of the document and put back, and CSS animations on a moved element start over:
 * the card came in again (`.arrive`) and its small chart drew itself again, as the page
 * does when it arrives. Both are long over by the time a card can be dragged, and are ended
 * here for good: the chart's is in its picture, which is drawn afresh when the period changes.
 */
function arrived(li: HTMLElement) {
  for (const el of li.querySelectorAll<HTMLElement>('.arrive')) el.style.animation = 'none'
  const chart = li.querySelector('[data-mini] svg')
  chart?.classList.remove('mini-in', 'mini-two')
  // What only the drawing-in shows and then puts out: the white of a return visit, its mark.
  for (const el of chart?.querySelectorAll('.mini-new, .mini-then') ?? []) el.remove()
}
const THRESHOLD = 6 // px of travel before a press becomes a drag
// What a lifted card says in its change line until it is over another coin, in the grey of
// a label: what a drag is for, said when one begins and nowhere before. (The only word of it
// was the last line of the page, under a hundred rows, and a card that could be picked up
// was taken for a list that could be put in order.) Not on a pinned card: over its
// neighbours it is being put in order, and its one line would have to make room.
const HINT = 'drag onto a coin'
const LABEL = 'rgb(255 255 255 / 0.45)'
// On touch a vertical drag is the page scroll, so a card is picked up by holding it: a finger
// that rests this long (ms) without moving more than SLOP px lifts it. One that moves is a scroll.
const HOLD = 350
const SLOP = 8
// A held card near the top or bottom of the window scrolls the page, so it can be taken to
// rows that are off screen: within EDGE px of the bottom, or of the header's lower edge
// (EDGE_TOP px down), faster the further in, up to SCROLL px a second.
const EDGE = 90
const EDGE_TOP = 150
const SCROLL = 900

// The card is moved by a spring, stepped every frame, not by a CSS curve: stiffness and damping
// per second squared / per second, for a mass of 1.
// Held: stiff and nearly critically damped, so the card trails the pointer by a hair and never
// wobbles in the hand.
const FOLLOW = { k: 1100, c: 56 }
// Let go: softer and under-damped (ratio about 0.6), so it flies home with the speed it was
// thrown at, passes the slot once by roughly a tenth of the distance and settles. At 0.45 it
// overshot by a fifth and landed half on the next row.
const HOME = { k: 340, c: 22 }
// The lift: scale to LIFT on the grab and back to 1 on release, on its own quicker spring.
const LIFT = 1.025
const SCALE = { k: 520, c: 30 }
// The card leans into its motion, pivoting on the point it is held by: degrees per px/s.
const TILT = 0.0011
const MAX_TILT = 1.3
// Past the first or last row the card follows at a quarter of the pointer's travel.
const RUBBER = 0.25
// A hidden card fades, then the list closes over its place (ms, and the curve the panels use).
const CLOSE = 260
const CLOSE_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
// What is set on a card while the list closes over it, and cleared after.
const CLOSED = ['height', 'minHeight', 'marginBottom', 'overflow', 'pointerEvents'] as const
// The fade (ms).
const FADE = 180

// How long each chart file's span is (ms): the files give no times, only a shape.
const DAY = 864e5
const SPAN_MS: Record<string, number> = { '1d': DAY, '7d': 7 * DAY, '30d': 30 * DAY }
// The coins that are spinning (lib/spin.ts): the angle each is at and its next frame. Kept
// outside the list's effect, which runs again with every refresh while a coin may be turning.
const spins = new WeakMap<HTMLElement, { a: number; raf: number }>()

/** Turns a coin's logo to `a` degrees, with the band of light where that angle puts it. */
function face(coin: HTMLElement, a: number) {
  coin.style.transform = `perspective(240px) rotateY(${a.toFixed(2)}deg)`
  coin.style.setProperty('--sheen', String(((((a + 45) % 180) + 180) % 180) / 180))
}

/**
 * Lets go of a coin at angle `a` and speed `v` (deg/ms): it spins down and ends face-on. Also
 * how the capy marks the coin it has found (capy-peek.tsx).
 */
export function spin(coin: HTMLElement, a: number, v: number) {
  const s = plan(a, v)
  const from = performance.now()
  const state = { a, raf: 0 }
  spins.set(coin, state)
  coin.setAttribute('data-spin', '')
  const tick = (now: number) => {
    const t = now - from
    if (t >= s.ms + BACK) {
      // Face-on is no turn at all: nothing is left on the element.
      spins.delete(coin)
      coin.style.transform = ''
      coin.style.removeProperty('--sheen')
      return coin.removeAttribute('data-spin')
    }
    face(coin, (state.a = at(s, t)))
    state.raf = requestAnimationFrame(tick)
  }
  state.raf = requestAnimationFrame(tick)
}
// The span every chart opens on: the header's period (a row on 7D showed a week's line and
// figure, and opened on a day's), or a day where there is no chart of it (1H). Then, once a
// chip is pressed, that one, for every row opened after, until the header's period changes.
// One way only: a card's chip is that coin's chart, and never the header's period.
let range = '1d'
// The header's period as last seen (a row's `home`: 1H, 24H, 7D, 1Y), and the span for each.
let header = ''
const OPENS: Record<string, string> = { '7D': '7d', '1Y': '1y' }

/**
 * Write a row's change: what it is over, the percent, the arrow's turn and the colour. The
 * parts are React's; each is written the way React writes it, so it can still update them.
 */
export function setChange(li: HTMLElement, over: string, pct: number | null) {
  const note = li.querySelector<HTMLElement>('[data-flip-note]')
  const word = note?.querySelector('[data-change-over]')
  const figure = note?.querySelector('[data-change]')
  if (!note || !word || !figure) return
  word.textContent = over
  figure.textContent = percent(pct)
  // No figure: the dash alone, in the label's grey.
  const up = pct === null || rising(pct)
  const arrow = note.querySelector('[data-arrow] svg')
  arrow?.classList.toggle('rotate-90', !up)
  arrow?.parentElement?.classList.toggle('hidden', pct === null)
  note.style.color = pct === null ? 'rgb(255 255 255 / 0.45)' : up ? '#14c94d' : '#ff4a4d'
}

/**
 * Write one of an open card's changes (coin-list.tsx, `Change`): the figure, the arrow's turn
 * and the colour, as `setChange` writes the row's.
 */
function setFigure(el: HTMLElement, pct: number | null) {
  const figure = el.querySelector('[data-figure]')
  if (!figure) return
  figure.textContent = brief(pct)
  const up = pct === null || rising(pct)
  const arrow = el.querySelector('svg')
  arrow?.classList.toggle('rotate-90', !up)
  arrow?.parentElement?.classList.toggle('hidden', pct === null)
  el.style.color = pct === null ? 'rgb(255 255 255 / 0.45)' : up ? '#14c94d' : '#ff4a4d'
}

/**
 * Show `text` in a row's change line in place of the change, or (null) the change again. The
 * line's own children are hidden (globals.css, `[data-reading]`), never replaced: they are
 * React's, and it could no longer update ones that had been swapped out.
 */
function readout(note: HTMLElement, text: string | null) {
  let el = note.querySelector('[data-readout]')
  if (text === null) {
    el?.remove()
    return note.removeAttribute('data-reading')
  }
  if (!el) {
    el = document.createElement('span')
    el.setAttribute('data-readout', '')
    note.append(el)
  }
  el.textContent = text
  note.setAttribute('data-reading', '')
}

type Drag = {
  li: HTMLLIElement
  i: number
  startY: number
  startScroll: number // the page's scroll when the card was picked up
  clientY: number // where the pointer is now, in the window
  tops: number[] // each row's top, relative to the list
  seen: number[] // the rows that are on the page (not hidden), by index, top to bottom
  height: number
  // The kept cards (coin-list.tsx), by index, if this is one: over one of them it is sorted
  // among them, not compared. `pitch`: from one card's top to the next. `home`: where it
  // goes when let go, px from its slot (0, or the slot of the kept card it was dropped on).
  group: number[]
  pitch: number
  home: number
  target: number
  priceEl: HTMLElement | null
  noteEl: HTMLElement | null
  capEl: HTMLElement | null
  capText: string
  priceHtml: string
  noteColor: string
  shown: number // the price on screen, easing toward `goal`
  goal: number
  to: number // where the pointer wants the card, px from its slot
  y: number // where the card is, and how fast it is going
  vy: number
  s: number
  vs: number
  rot: number
  released: boolean
  last: number
  raf: number
}

/**
 * The list of coin cards, with drag-to-compare: drag a card up or down the stack and, while
 * it is held over another row, its price shows what it would be at that row's market cap.
 * Let go and it springs back. Nothing is reordered, but for the kept coins above the list
 * (coin-list.tsx): one of those held over another is not compared with it. The others make
 * room, and let go it stays there (kept.tsx stores the order, and the server is asked for
 * the list in it).
 *
 * And hiding: the x beside a card and the Hide button in an open row's panel (both
 * `[data-hide]`) take the card out, and the list closes over it. The coin is hidden in this
 * browser (hidden.tsx) until it is asked back: from the row of hidden coins above the list, or
 * by searching for it.
 *
 * The rows are server-rendered children. This only adds listeners and writes to the dragged
 * row's DOM directly (transform, price text), so a drag never re-renders React and the glass.
 * Hooks in the markup: `li[data-i]`, `[data-flip-price]`, `[data-flip-note]`.
 * With a mouse or pen the card is dragged straight off; on touch it is held first (HOLD), as a
 * vertical drag there is the page scroll.
 *
 * And press-to-open: a press that does not move (a click, a tap, Enter or Space on the row)
 * opens that row's extra figures, and shuts whichever row was open. Also done on the DOM:
 * `data-open` on the `li`, which the stylesheet turns into the panel's height (.detail).
 * Hooks: `[data-row]` (the part that is pressed), `[data-detail]` (the panel; presses in it
 * do not open or shut it, so its text can be selected), `[data-spark]` (the slot for the
 * panel's chart, which names its coin), `[data-range]` (the chips that pick the chart's span).
 */
export function FlipList({ coins, children }: { coins: FlipCoin[]; children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null)
  const router = useRouter()

  // The list has come back from the server.
  useLayoutEffect(() => {
    // A pinned row that was put away (`closeOver`, below) is out of the list now, or in it
    // as a card: either way no longer a place in the panel.
    for (const li of ref.current?.querySelectorAll('li[data-away]') ?? []) li.removeAttribute('data-away')
  }, [coins])

  useEffect(() => {
    const ol = ref.current
    if (!ol) return

    // `coin`: the press began on the coin's logo, which a sideways move spins. `turn`: it is
    // being turned, from angle `from` when the pointer was at `x`, and is at `a` now.
    let press: {
      li: HTMLLIElement
      i: number
      x: number
      y: number
      touch: boolean
      coin: HTMLElement | null
      turn: { from: number; x: number; a: number; moves: { t: number; x: number }[] } | null
    } | null = null
    let hold = 0 // the timer of a touch that may become a pick-up
    let drag: Drag | null = null
    let closing = 0 // the timer of a list closing over a card that is leaving it
    let leaving: HTMLLIElement | null = null // a card on its way out, hidden
    // The click that ends a drag lands on the row: it must not open it.
    let dragged = false
    let sorted = false // kept cards are in a new order, and the list in it is on its way
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches

    const rows = () => Array.from(ol.querySelectorAll<HTMLLIElement>('li[data-i]'))

    // Each card's glass draws a picture of the page behind it, and takes it again only when
    // told the glass moved. The kit listens (capture, on window) for a scroll of a box that
    // holds the glass: a scroll event on the list is that signal. Without it a row the held
    // card passed over keeps a ghost of it in its glass.
    const retake = () => ol.dispatchEvent(new Event('scroll'))

    // Open `li`'s panel and shut the one that was open; `null`, or the open row itself, only shuts.
    // The cards under it slide as it grows, and the glass on each is told nothing of a move
    // that CSS makes: `followGlass` measures them every frame until they are at rest, and the
    // pictures behind them are taken again once the 280ms is over.
    // Fetch (once) and draw an open row's chart for the span in `range`, and mark that span's
    // chip. Drawn only if, when the points arrive, the row is still open and still wants them.
    /** Back to the change the row shows shut. */
    const homeChange = (li: HTMLLIElement) => {
      const home = coins[Number(li.dataset.i)]?.home
      // The list has no figure for a year: that one is worked out here, once it can be.
      if (home) setChange(li, home[0], home[1] ?? (home[0] === '1Y' ? yearChange(li) : null))
    }

    const spark = (li: HTMLLIElement) => {
      const box = li.querySelector<HTMLElement>('[data-spark]')
      const id = box?.dataset.id
      if (!box || !id) return
      const file = range
      box.dataset.want = file
      // The row's change goes with its chart. The list has no figure for a year: that one is
      // worked out from the chart's own points when they arrive (y is minus the price).
      const coin = coins[Number(li.dataset.i)]
      // (No figure in the list, null, is treated the same way.)
      const pct = coin?.changes[file] ?? undefined
      // The change over the span, and beside the chips the price the span began at: today's
      // price with the change undone.
      const show = (pct: number) => {
        setChange(li, SPANS[file] ?? file, pct)
        const from = li.querySelector('[data-from]')
        if (from && coin && pct > -100) from.textContent = price(coin.price / (1 + pct / 100))
        // And when that was, in the chip's own word: "7D ago".
        const when = li.querySelector('[data-from-when]')
        if (when) when.textContent = `${SPANS[file] ?? file} ago`
      }
      if (pct !== undefined) show(pct)
      for (const chip of li.querySelectorAll('[data-range]')) chip.setAttribute('aria-pressed', String(chip.getAttribute('data-range') === file))
      sparkPoints(file, id).then(
        (got) => {
          if (!li.hasAttribute('data-open') || box.dataset.want !== file) return
          // Real prices are cut to the span and ended at the price the card shows.
          const pts = coin ? lineNow(file, got, coin.price, undone(coin.price, pct)) : got
          // (y is minus the price, so the ratio of the two is the ratio of the prices.)
          const change = pct ?? (pts[pts.length - 1][1] / pts[0][1] - 1) * 100
          if (pct === undefined) show(change)
          // What the chart's points are, for reading it (drawSpark). Real prices and their
          // times as they stand (a year's, and a listed coin's shorter spans); a file's are
          // a shape, set against the span and its change.
          const xs = pts.map((p) => p[0])
          const [first, across] = [xs[0], xs[xs.length - 1] - xs[0] || 1]
          const today = Date.now()
          const read: Reading =
            priced(got)
              ? { span: file, times: xs, prices: pts.map((p) => -p[1]) }
              : {
                  span: file,
                  times: xs.map((x) => today - (SPAN_MS[file] ?? DAY) * (1 - (x - first) / across)),
                  prices: coin ? prices(pts.map((p) => p[1]), coin.price, change) : null,
                }
          drawSpark(box, pts, still, change >= 0, coin ? price(coin.price) : '', coin?.pegged ?? false, read)
        },
        () => {
          if (box.dataset.want !== file) return
          // No chart to be had (the request failed, or this coin has none): said where it
          // would be. Left empty, the card had a pressed chip over a blank space.
          const none = document.createElement('p')
          none.className = 'absolute inset-0 flex items-center justify-center font-mono text-[12px] text-white/35'
          none.textContent = 'Chart is not loading right now.'
          box.replaceChildren(none)
        },
      )
    }

    // The year's figures in an open card: its change, in the line of changes under the chart,
    // and its high and low, each with how far the price is from it. The list has none of
    // them: they are worked out from the coin's year of prices (spark.ts), asked for when the
    // card opens. Until those arrive, and if they do not, each stays the dash the server wrote.
    const year = (li: HTMLLIElement) => {
      const id = li.dataset.id
      if (!id) return
      sparkPoints('1y', id).then(
        () => {
          if (!li.isConnected) return
          const change = li.querySelector<HTMLElement>('[data-year-change]')
          if (change) setFigure(change, yearChange(li))
          const s = yearStanding(li)
          if (!s) return
          const write = (mark: string, text: string) => {
            const el = li.querySelector(mark)
            if (el) el.textContent = text
          }
          write('[data-year="high"]', price(s.high))
          write('[data-year-off="high"]', away(s.below, 'below'))
          write('[data-year="low"]', price(s.low))
          write('[data-year-off="low"]', away(s.above, 'above'))
        },
        () => {},
      )
    }

    // Keeps an opening row where it is in the window, frame by frame, while the cards over
    // it change height (one shutting, a pinned one giving its margins back), and takes it
    // from `from` to `to` (px down the window) where its own foot needs the room. By the
    // row's place as measured, not by a scroll set going beside the panels: the two keep
    // different time, and the row went up with the panel and came back with the scroll.
    let keeping = 0
    const keep = (li: HTMLLIElement, from: number, to: number) => {
      const began = performance.now()
      const step = () => {
        const t = Math.min(1, (performance.now() - began) / 280) // the panel's 280ms
        const want = from + (to - from) * (1 - (1 - t) ** 3)
        const off = li.getBoundingClientRect().top - want
        if (Math.abs(off) >= 0.5) window.scrollBy({ top: off, behavior: 'instant' })
        if (t < 1) keeping = requestAnimationFrame(step)
      }
      keeping = requestAnimationFrame(step)
    }
    // A wheel or a finger moving the page takes it over.
    const letGo = () => cancelAnimationFrame(keeping)

    // `jump`: the row was sent for from somewhere else (search), and is shown from its top.
    const open = (li: HTMLLIElement | null, jump = false) => {
      cancelAnimationFrame(keeping)
      const was = ol.querySelector<HTMLLIElement>('li[data-open]')
      // Where the page goes as the row opens. A row that was pressed opens where it is: it
      // stays under the pointer, and the page moves only as far as shows the card's foot
      // (lib/keys.ts, `least`). Every row used to go up to just under the header, and one
      // pressed low in the window left the pointer over some other coin. A row that search
      // sent for still does: nobody is pointing at it, and from its top it is read whole.
      // Measured on the list as it is about to be: this row open,
      // and the one that was open shut. One above this takes its panel out from over it, and
      // a pinned coin's card is a slim row again and gives its margins back; a pinned coin
      // that opens takes margins of its own. None of that is worked out here (the panel's
      // height alone was, and a row opened under an open pinned coin came to rest 17px too
      // high, its top edge under the header). The list is put in that state for the length
      // of the measurement, with the panels' transitions off (`data-snap`), and put back:
      // nothing is painted in between, and what follows opens and shuts them as ever.
      let top: number | null = null
      let end = 0 // where the row's top is in the window once it is there
      const from = li?.getBoundingClientRect().top ?? 0
      if (li && li !== was) {
        ol.setAttribute('data-snap', '')
        was?.removeAttribute('data-open')
        li.setAttribute('data-open', '')
        const box = li.getBoundingClientRect()
        const by = jump ? rest(li) : least(box.top, from, box.bottom, rest(li), window.innerHeight - UNDER * pageScale())
        top = window.scrollY + by
        end = box.top - by
        li.removeAttribute('data-open')
        was?.setAttribute('data-open', '')
        void ol.offsetHeight // back as it was, before the transitions are
        ol.removeAttribute('data-snap')
      }
      // A pinned card's top line is laid out again as it opens or shuts: see `placed`.
      const pinned = still ? [] : [was, li === was ? null : li].flatMap((card) => (card?.hasAttribute('data-kept') ? placed(card) : []))
      if (was) {
        was.removeAttribute('data-open')
        homeChange(was)
        was.querySelector('[data-row]')?.setAttribute('aria-expanded', 'false')
      }
      if (li && li !== was) {
        li.setAttribute('data-open', '')
        li.querySelector('[data-row]')?.setAttribute('aria-expanded', 'true')
        spark(li)
        year(li)
      }
      if (!was && !li) return
      for (const settle of pinned) settle()
      // The coin on the logo's head becomes the open row's coin, and goes back when it shuts.
      const now = ol.querySelector<HTMLLIElement>('li[data-open]')
      capyHolds(now ? Number(now.dataset.id) : null)
      followGlass(ol)
      setTimeout(retake, 320)
      if (top === null || !li) return
      if (jump || still) return window.scrollTo({ top, behavior: still ? 'instant' : 'smooth' })
      keep(li, from, end)
    }

    // `landed`: the card came to rest where it was let go (and was not cut short on its way).
    const finish = (d: Drag, landed = false) => {
      drag = null
      d.li.style.transformOrigin = ''
      d.li.removeAttribute('data-flip-drag')
      if (d.priceEl) d.priceEl.innerHTML = d.priceHtml
      const all = rows()
      placeAll(d, all, null)
      const to = all[d.target]
      if (landed && d.home && to) {
        // A kept card, dropped on another: the new order is stored and asked for, and the card
        // is put in its new place in the page here, with the offsets that had the cards there
        // let go in the same frame, so nothing is seen to move.
        // Not left to the list coming back: the panel's joins are drawn by which card follows
        // which (globals.css, `[data-kept] + [data-kept]`), and held by their offsets until
        // then (a third of a second) the cards were in their new places with the corners,
        // the lip and the lines of their old ones.
        // React still has the old order, and puts the cards in the new one itself when the
        // list arrives: each card it moves goes in before the next one that stays, so it
        // comes to this same order from here as it would from the old.
        sorted = true
        const cards = d.group.flatMap((g) => all[g] ?? [])
        // Which row of the panel each is, for the lit line (`--at`, coin-list.tsx): the same
        // numbers, given out again in the new order.
        const ats = cards.map((li) => li.style.getPropertyValue('--at'))
        if (d.target > d.i) to.after(d.li)
        else to.before(d.li)
        rows()
          .filter((li) => cards.includes(li))
          .forEach((li, k) => li.style.setProperty('--at', ats[k]))
        for (const li of cards) {
          arrived(li)
          // With no transition: a card's own (globals.css, `li[data-i]`) ran each from its new
          // place plus its old offset back to its new place, a jump of a row and a slide home.
          li.style.transition = 'none'
          li.style.transform = ''
        }
        void ol.offsetHeight
        for (const li of cards) li.style.transition = ''
        moveKept(Number(d.li.dataset.id), Number(to.dataset.id))
        router.refresh()
      } else {
        for (const g of d.group) if (all[g]) all[g].style.transition = all[g].style.transform = ''
        d.li.style.transform = d.li.style.transition = ''
      }
      retake()
    }

    // Tells each of the other kept cards what it is in the panel while the held one is over
    // slot `t` and they have made room: the stylesheet draws the panel's corners, lines and
    // the well by it (globals.css, `data-sort`). Over its own slot (and once it is let go
    // there, or put in the page in its new place): nothing, the page's order says it.
    const placeAll = (d: Drag, all: HTMLLIElement[], t: number | null) => {
      const [from, to] = [d.group.indexOf(d.i), t === null ? -1 : d.group.indexOf(t)]
      const last = d.group.length - 1
      // Which row of the panel each is, for the lit line (`--i`): the cards' own numbers.
      const ats = d.group.map((g) => all[g]?.style.getPropertyValue('--at') ?? '')
      d.group.forEach((g, k) => {
        const li = all[g]
        if (!li || g === d.i) return
        if (to < 0 || to === from) {
          li.removeAttribute('data-sort')
          li.style.removeProperty('--i')
          return
        }
        // Its row now: one up if the held card came from over it and is now under, one down
        // the other way.
        const row = k - (from < k && k <= to ? 1 : 0) + (to <= k && k < from ? 1 : 0)
        // The well is the held card's row, drawn by the row over it, or, when it is the
        // first, by the row under.
        const well = to === 0 ? row === 1 && 'over' : row === to - 1 && (to === last ? 'end' : 'under')
        li.setAttribute('data-sort', [row === 0 && 'top', row === last && 'foot', well].filter(Boolean).join(' '))
        li.style.setProperty('--i', ats[row])
      })
    }

    // The kept cards between a held kept card's slot and the one it is over (`t`) move one
    // place toward its slot, to make room; the rest are where they belong.
    const makeRoom = (d: Drag, t: number) => {
      const all = rows()
      placeAll(d, all, t)
      let moved = false
      for (const g of d.group) {
        const li = all[g]
        if (!li || g === d.i) continue
        const y = d.i < g && g <= t ? -d.pitch : t <= g && g < d.i ? d.pitch : 0
        const to = y ? `translate3d(0, ${y}px, 0)` : ''
        if (li.style.transform === to) continue
        moved = true
        // It goes a little past its place and comes back: a card that was nudged, not slid.
        li.style.transition = still ? 'none' : 'transform 300ms cubic-bezier(0.3, 1.35, 0.45, 1)'
        li.style.transform = to
      }
      if (!moved) return
      followGlass(ol)
      navigator.vibrate?.(5) // each place it takes is a tick in the hand, where the browser allows one
    }

    // What hiding a card comes to. A coin of the list is hidden by a style rule (hidden.tsx).
    // A kept coin (`data-kept`, coin-list.tsx) is let go as well, and the server is asked for
    // the list again. If it is one of the list (`data-kept="top"`) it comes back in its place
    // there, hidden by that rule. If it is not, its card was only in the page because it was
    // kept, and is not hidden but taken out of view here until the list comes back without it.
    const putAway = (li: HTMLLIElement) => {
      const id = Number(li.dataset.id)
      if (!li.hasAttribute('data-kept')) return hide(id)
      unkeep(id)
      if (li.dataset.kept === 'top') hide(id)
      else li.style.display = 'none'
      router.refresh()
    }

    // A card that has faded out: the list closes over its place, and then the
    // coin is hidden (a style rule, hidden.tsx) and the card is as it was, for when it is
    // shown again. The cards below slide up by CSS, which the glass is told nothing of:
    // `followGlass` measures them until they are at rest.
    const closeOver = (li: HTMLLIElement, done: () => void) => {
      const put = () => {
        for (const p of CLOSED) li.style[p] = ''
        // A pinned row stays in the page, not shown, until the list comes back without it:
        // its panel goes by this mark till then (globals.css), and the effect on `coins`
        // takes it off.
        if (li.hasAttribute('data-kept')) li.setAttribute('data-away', 'gone')
        putAway(li)
        done()
      }
      if (still) return put()
      li.style.opacity = '0'
      li.style.pointerEvents = 'none'
      li.style.overflow = 'hidden'
      li.style.minHeight = '0'
      li.style.height = `${li.offsetHeight}px`
      // The gap that was under it goes too (taken off whatever margin the row has). The
      // pinned rows are one panel with no gap between them (globals.css takes it back off
      // each after the first, as a margin on it), and counting one there drew the rows
      // under 13px too far up, to jump back when the list came in again: a row's own
      // margin is counted with its gap.
      const px = (side: 'marginTop' | 'marginBottom') => parseFloat(getComputedStyle(li)[side]) || 0
      const shut = `${px('marginBottom') - (parseFloat(getComputedStyle(ol).rowGap) || 0) - px('marginTop')}px`
      // When the first row of a panel goes, the row under it is the first from here on and
      // has no such margin (globals.css, `data-away="closing"`): this row's takes that up
      // now, before there is a transition, so the two changes come to nothing moving.
      const first = li.matches('li[data-kept]:not(li[data-kept] + li)') && li.nextElementSibling?.matches('li[data-kept]')
      li.setAttribute('data-away', 'closing')
      if (first) li.style.marginBottom = shut
      void li.offsetHeight // the height to close from is in place before the transition is
      li.style.transition = `height ${CLOSE}ms ${CLOSE_EASE}, margin-bottom ${CLOSE}ms ${CLOSE_EASE}`
      li.style.height = '0px'
      li.style.marginBottom = shut
      followGlass(ol)
      closing = window.setTimeout(put, CLOSE + 20)
    }

    // By the x beside a card or the panel's Hide button (`[data-hide]`): the card fades where
    // it is, its panel shutting, and the list closes over it.
    const dismiss = (li: HTMLLIElement) => {
      if (drag || leaving) return
      leaving = li
      capyCatches(Number(li.dataset.id))
      // By the x beside a shut card, whatever card is open stays open.
      if (li.hasAttribute('data-open')) open(null)
      // On its way out (globals.css gives a pinned row's place in its panel a look meanwhile).
      li.setAttribute('data-away', '')
      const done = () => {
        li.style.transition = li.style.opacity = li.style.transform = ''
        if (li.getAttribute('data-away') !== 'gone') li.removeAttribute('data-away')
        leaving = null
        retake()
      }
      if (still) return closeOver(li, done)
      li.style.transition = `opacity ${FADE}ms ease, transform ${FADE}ms ease`
      li.style.opacity = '0'
      li.style.transform = 'scale(0.97)'
      closing = window.setTimeout(() => closeOver(li, done), FADE)
    }

    const frame = (now: number) => {
      if (!drag) return
      const d = drag
      const dt = Math.min((now - d.last) / 1000, 1 / 30) // a dropped frame must not fling the card
      d.last = now
      // Held near the top or bottom of the window: scroll the page and keep the card under
      // the pointer.
      if (!d.released) {
        const low = window.innerHeight - EDGE
        const over = d.clientY < EDGE_TOP ? d.clientY - EDGE_TOP : d.clientY > low ? d.clientY - low : 0
        if (over) {
          const before = window.scrollY
          window.scrollBy({ top: Math.max(-1, Math.min(1, over / EDGE)) * SCROLL * dt, behavior: 'instant' })
          if (window.scrollY !== before) aim(d)
        }
      }
      const toY = d.released ? d.home : d.to
      const toS = d.released ? 1 : LIFT
      const { k, c } = d.released ? HOME : FOLLOW
      // Four small steps a frame keep the stiff spring stable.
      const h = dt / 4
      for (let n = 0; n < 4; n++) {
        d.vy += (-k * (d.y - toY) - c * d.vy) * h
        d.y += d.vy * h
        d.vs += (-SCALE.k * (d.s - toS) - SCALE.c * d.vs) * h
        d.s += d.vs * h
      }
      // It leans into its motion.
      const lean = still ? 0 : Math.max(-MAX_TILT, Math.min(MAX_TILT, d.vy * TILT))
      d.rot += (lean - d.rot) * Math.min(1, dt * 14)
      d.li.style.transform = `translate3d(0, ${d.y.toFixed(2)}px, 0) rotate(${d.rot.toFixed(3)}deg) scale(${d.s.toFixed(4)})`

      // The number eases toward its goal: it ticks, not jumps.
      d.shown += (d.goal - d.shown) * Math.min(1, dt * 14)
      if (Math.abs(d.goal - d.shown) < d.goal * 0.0005) d.shown = d.goal
      if (d.priceEl) d.priceEl.textContent = price(d.shown)

      const home = Math.abs(d.y - d.home) < 0.25 && Math.abs(d.vy) < 4 && Math.abs(d.s - 1) < 0.002 && d.shown === d.goal
      if (d.released && home) return finish(d, true)
      d.raf = requestAnimationFrame(frame)
    }

    const setTarget = (t: number) => {
      if (!drag || t === drag.target) return
      const d = drag
      const all = rows()
      all[d.target]?.removeAttribute('data-flip-target')
      d.target = t
      const self = coins[d.i]
      const other = coins[t]
      if (!self || !other) return
      // Over its own slot, or (a kept card) over another kept card, where it is being sorted:
      // its own figures.
      const sorting = d.group.includes(t)
      const own = t === d.i || sorting
      makeRoom(d, sorting ? t : d.i)
      // A pegged coin at another's cap costs the same: its cap is what changes.
      d.goal = own || self.pegged ? self.price : flipPrice(self.price, self.cap, other.cap)
      // The cap under the name is the one the price is at: the other coin's. (Only a pegged
      // coin's was changed, and XRP read $0.52 beside its own $47B, which it is not at.)
      if (d.capEl) d.capEl.textContent = own ? d.capText : cap(other.cap)
      if (!d.noteEl) return
      if (own) {
        const hint = !d.group.length
        readout(d.noteEl, hint ? HINT : null)
        d.noteEl.style.color = hint ? LABEL : d.noteColor
      } else {
        all[t]?.setAttribute('data-flip-target', '')
        readout(d.noteEl, `${multiple(self.cap, other.cap)} · at ${other.symbol} cap`)
        d.noteEl.style.color = other.cap >= self.cap ? '#14c94d' : '#ff4a4d'
      }
    }

    const begin = (p: NonNullable<typeof press>) => {
      // An open row is shut first, at once (`data-snap` switches the panel's transition off):
      // the rows are measured on the next line, and must be where they will stay.
      if (ol.querySelector('li[data-open]')) {
        ol.setAttribute('data-snap', '')
        open(null)
        requestAnimationFrame(() => ol.removeAttribute('data-snap'))
      }
      const all = rows()
      const priceEl = p.li.querySelector<HTMLElement>('[data-flip-price]')
      const noteEl = p.li.querySelector<HTMLElement>('[data-flip-note]')
      const capEl = p.li.querySelector<HTMLElement>('[data-flip-cap]')
      const own = coins[p.i]?.price ?? 0
      drag = {
        li: p.li,
        i: p.i,
        startY: p.y,
        startScroll: window.scrollY,
        clientY: p.y,
        tops: all.map((li) => li.offsetTop),
        // A hidden row has no place on the page: the card is never over it.
        seen: all.flatMap((li, i) => (li.offsetParent ? [i] : [])),
        height: p.li.offsetHeight,
        group: p.li.hasAttribute('data-kept') ? all.flatMap((li, i) => (li.hasAttribute('data-kept') && li.offsetParent ? [i] : [])) : [],
        // Measured to the fraction (a card's height is not a whole number of px on every
        // screen), so the cards are held exactly where the new order will put them. The
        // kept cards are one panel, with none of the list's gap between them: the
        // stylesheet takes it back off each one after the first, as a margin.
        pitch: pageBox(p.li).height + (parseFloat(getComputedStyle(ol).rowGap) || 0) + (parseFloat(getComputedStyle(ol.querySelector('li[data-kept] + li[data-kept]') ?? ol).marginTop) || 0),
        home: 0,
        target: p.i,
        priceEl,
        noteEl,
        capEl,
        capText: capEl?.textContent ?? '',
        priceHtml: priceEl?.innerHTML ?? '',
        noteColor: noteEl?.style.color ?? '',
        shown: own,
        goal: own,
        to: 0,
        y: 0,
        vy: 0,
        s: 1,
        vs: 0,
        rot: 0,
        released: false,
        last: performance.now(),
        raf: 0,
      }
      // Pivot on the point the card is held by, so the lean reads as a held object's.
      p.li.style.transformOrigin = `${p.x / pageScale() - pageBox(p.li).left}px 50%`
      p.li.style.transition = 'none'
      p.li.setAttribute('data-flip-drag', '')
      document.documentElement.setAttribute('data-flipping', '')
      if (noteEl && !drag.group.length) {
        readout(noteEl, HINT)
        noteEl.style.color = LABEL
      }
      drag.raf = requestAnimationFrame(frame)
    }

    // Let go: the spring takes the card home from wherever it is, at whatever speed it has.
    const release = () => {
      if (!drag || drag.released) return
      const d = drag
      d.released = true
      // A kept card let go over another kept card goes to that card's slot, not back to its own.
      if (d.group.includes(d.target)) d.home = (d.group.indexOf(d.target) - d.group.indexOf(d.i)) * d.pitch
      rows()[d.target]?.removeAttribute('data-flip-target')
      d.goal = coins[d.i]?.price ?? d.goal
      if (d.capEl) d.capEl.textContent = d.capText
      if (d.noteEl) {
        readout(d.noteEl, null)
        d.noteEl.style.color = d.noteColor
      }
      document.documentElement.removeAttribute('data-flipping')
      dragged = true
      setTimeout(() => (dragged = false), 0)
      // The glass is measured only while the pointer is down: on the way home it is followed,
      // or the card's text would fly back without its glass and lie over the row it left.
      followGlass(ol)
      // The coin on the logo's head hops: it felt the drop.
      playCapy('land')
      if (still) {
        d.vy = d.vs = 0
        d.y = d.home
        d.s = 1
        d.shown = d.goal
      }
    }

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary || drag || leaving || sorted) return
      const li = (e.target as Element).closest<HTMLLIElement>('li[data-i]')
      if (!li || (e.target as Element).closest('[data-detail]')) return
      // Reduced motion: the logo is part of the card, as it was.
      const coin = still ? null : (e.target as Element).closest<HTMLElement>('[data-coin]')
      press = { li, i: Number(li.dataset.i), x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', coin, turn: null }
      clearTimeout(hold)
      // A press on a coin that is spinning catches it, at the angle it had: from here it
      // turns with the pointer. Not a pick-up, and when let go not a click.
      const going = coin && spins.get(coin)
      if (coin && going) {
        cancelAnimationFrame(going.raf)
        press.turn = { from: going.a, x: e.clientX / pageScale(), a: going.a, moves: [] }
        return
      }
      if (!press.touch) return
      // Touch: the card is picked up if the finger is still resting on it after HOLD.
      hold = window.setTimeout(() => {
        if (!press) return
        begin(press)
        press = null
        navigator.vibrate?.(8) // a tick in the hand, where the browser allows one
      }, HOLD)
    }

    // Where the card should be, and which row it is over, from where the pointer is. The
    // page may have scrolled under the pointer since the card was picked up.
    const aim = (d: Drag) => {
      // How far the pointer has come, in the page's px: the rows' places and the card's
      // offset are in those (scale.ts).
      let dy = (d.clientY - d.startY + (window.scrollY - d.startScroll)) / pageScale()
      // Rubber band past either end of the list.
      const min = d.tops[d.seen[0]] - d.tops[d.i]
      const max = d.tops[d.seen[d.seen.length - 1]] - d.tops[d.i]
      if (dy < min) dy = min + (dy - min) * RUBBER
      if (dy > max) dy = max + (dy - max) * RUBBER
      d.to = dy
      // The row under the dragged card's centre.
      const centre = d.tops[d.i] + dy + d.height / 2
      let t = d.seen[d.seen.length - 1]
      for (let n = 0; n < d.seen.length; n++) {
        const next = d.tops[d.seen[n + 1]]
        if (next === undefined || centre < (d.tops[d.seen[n]] + d.height + next) / 2) {
          t = d.seen[n]
          break
        }
      }
      setTarget(t)
    }

    const onMove = (e: PointerEvent) => {
      const p = press
      if (p?.coin && p.turn) {
        const turn = p.turn
        // In the page's px (scale.ts): a coin drawn larger turns as far for the same roll.
        const x = e.clientX / pageScale()
        turn.moves.push({ t: e.timeStamp, x })
        if (turn.moves.length > 12) turn.moves.shift()
        turn.a = turn.from + (x - turn.x) * DEG_PER_PX
        return face(p.coin, turn.a)
      }
      // On the logo, a move that is more sideways than up or down turns the coin. One that
      // is more up or down is what it is anywhere on the card: a drag, or on touch a scroll.
      if (p?.coin && !drag) {
        const dx = Math.abs(e.clientX - p.x)
        if (dx > (p.touch ? SLOP : THRESHOLD) && dx >= Math.abs(e.clientY - p.y)) {
          clearTimeout(hold)
          // From where the pointer is now, so the coin does not jump the slop.
          p.turn = { from: 0, x: e.clientX / pageScale(), a: 0, moves: [{ t: e.timeStamp, x: e.clientX / pageScale() }] }
          p.coin.setAttribute('data-spin', '')
          return
        }
      }
      if (p && !drag) {
        if (p.touch) {
          // A finger that moves before the card is up is scrolling the page.
          if (Math.abs(e.clientX - p.x) > SLOP || Math.abs(e.clientY - p.y) > SLOP) {
            clearTimeout(hold)
            press = null
          }
        } else if (Math.abs(e.clientY - p.y) > THRESHOLD || Math.abs(e.clientX - p.x) > THRESHOLD) {
          begin(p)
          press = null
        }
      }
      if (!drag || drag.released) return
      drag.clientY = e.clientY
      aim(drag)
    }

    const onUp = (e: PointerEvent) => {
      clearTimeout(hold)
      if (press?.coin && press.turn) {
        // Let go: the coin keeps the pointer's speed (none, if the browser took the touch).
        const v = e.type === 'pointerup' ? speed(press.turn.moves, e.timeStamp) * DEG_PER_PX : 0
        spin(press.coin, press.turn.a, v)
        // The click that follows is the end of the flick, not a press on the row.
        dragged = true
        setTimeout(() => (dragged = false), 0)
      }
      press = null
      release()
    }

    // A finger holding a card must not also scroll the page. `touch-action` cannot say so:
    // it is read when the finger lands, before anyone knows this is a pick-up. Cancelling
    // the touch's moves does it (the listener is not passive).
    const onTouchMove = (e: TouchEvent) => {
      if (((drag && !drag.released) || press?.turn) && e.cancelable) e.preventDefault()
    }
    // A long press is also how a phone opens its menu for the image under the finger.
    const onMenu = (e: MouseEvent) => {
      if (press?.touch || drag) e.preventDefault()
    }

    const onClick = (e: MouseEvent) => {
      if (dragged) return
      const target = e.target as Element
      const row = target.closest<HTMLElement>('[data-row]')
      if (row) {
        // A press leaves the row focused, and the next key of any kind (a screenshot's
        // will do) has the browser draw its focus ring round the row last pressed. The
        // ring is for someone moving by keyboard, whose Enter and Space come by `onKey`.
        row.blur()
        // A click no pointer made (`detail` 0) is search's (search.tsx, `reveal`).
        return open(row.closest<HTMLLIElement>('li[data-i]'), !e.detail)
      }
      const gone = target.closest('[data-hide]')?.closest<HTMLLIElement>('li[data-i]')
      if (gone) return dismiss(gone)
      // A chip in the panel: another span for the chart.
      const chip = target.closest<HTMLElement>('[data-range]')
      const li = chip?.closest<HTMLLIElement>('li[data-i]')
      if (!chip?.dataset.range || !li) return
      range = chip.dataset.range
      spark(li)
    }

    // The row is a button to the keyboard too.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      const row = (e.target as Element).closest('[data-row]')
      if (!row) return
      e.preventDefault() // Space would scroll the page
      open(row.closest<HTMLLIElement>('li[data-i]'))
    }

    // The coin's image starts a native drag of its URL on mouse move: not here.
    const onDragStart = (e: DragEvent) => e.preventDefault()

    // This runs again when the server sends the list afresh (new prices, another period), and
    // React has then written the shut rows' change into a row left open: put its own back.
    // Another period in the header: charts open on it from here on, and one left open goes
    // over to it (just below).
    const period = coins[0]?.home[0] ?? ''
    if (period !== header) {
      header = period
      range = OPENS[period] ?? '1d'
    }
    const stillOpen = ol.querySelector<HTMLLIElement>('li[data-open]')
    if (stillOpen) {
      spark(stillOpen)
      year(stillOpen) // the price it is measured against has changed
    }
    // And the shut rows: a change written here (a year's, or one left from an open card) is
    // not React's to correct when the period or the prices change, so each is set again.
    for (const li of rows()) if (li !== stillOpen) homeChange(li)

    // Coins were hidden or shown again (hidden.tsx): rows came or went, and the glass on
    // the rest has moved without being told.
    const onHidden = () => {
      followGlass(ol)
      setTimeout(retake, 80)
    }

    ol.addEventListener('pointerdown', onDown)
    ol.addEventListener('click', onClick)
    window.addEventListener('wheel', letGo, { passive: true })
    window.addEventListener('touchmove', letGo, { passive: true })
    window.addEventListener(HIDDEN_EVENT, onHidden)
    ol.addEventListener('keydown', onKey)
    ol.addEventListener('dragstart', onDragStart)
    ol.addEventListener('touchmove', onTouchMove, { passive: false })
    ol.addEventListener('contextmenu', onMenu)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      if (drag) {
        cancelAnimationFrame(drag.raf)
        finish(drag)
      }
      if (leaving) {
        clearTimeout(closing)
        for (const p of CLOSED) leaving.style[p] = ''
        leaving.style.transition = leaving.style.opacity = leaving.style.transform = ''
        putAway(leaving)
      }
      window.removeEventListener(HIDDEN_EVENT, onHidden)
      ol.removeEventListener('pointerdown', onDown)
      ol.removeEventListener('click', onClick)
      window.removeEventListener('wheel', letGo)
      window.removeEventListener('touchmove', letGo)
      cancelAnimationFrame(keeping)
      ol.removeEventListener('keydown', onKey)
      ol.removeEventListener('dragstart', onDragStart)
      ol.removeEventListener('touchmove', onTouchMove)
      ol.removeEventListener('contextmenu', onMenu)
      clearTimeout(hold)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [coins, router])

  return (
    <ol ref={ref} className="flex flex-col gap-[13px]">
      {children}
    </ol>
  )
}
