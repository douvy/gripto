'use client'

import { useEffect, useRef, type ReactNode } from 'react'

import { LIGHT } from '@/components/liquid-glass/engine'
import { followGlass } from '@/components/liquid-glass/glass-layer'
import { flipPrice, multiple } from '@/lib/flip'
import { price, rising } from '@/lib/format'

import { capyCatches, capyHolds, playCapy } from './capy-motion'
import { HIDDEN_EVENT, hide } from './hidden'

export type FlipCoin = {
  symbol: string
  price: number
  cap: number
  /** The change a shut row shows: what it is over ("24h"), and the percent. */
  home: [string, number]
  /** The percent change over each chart span the list has a figure for. */
  changes: Record<string, number>
}

// The chart spans' names on the page, for the word beside a row's change.
const SPANS: Record<string, string> = { '1d': '24h', '7d': '1w', '30d': '1m', '1y': '1y' }

// The glass kit lays white over a glass where it is pressed: 16% on a dark page, a grey patch
// across a third of a card. Turned down to a just-visible lift. It is the kit's own setting
// (read every frame), set here so that the kit's files stay as they came.
LIGHT.strengthDark = 0.035

// The gap left between the header and a row that has just been opened.
const UNDER = 16
const THRESHOLD = 6 // px of travel before a press becomes a drag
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
// Sideways the card is on a loose rail: the first RAIL px of the pointer's travel to either
// side are a hand's drift on the way up or down, and do not move it. Carried further than
// THROW of its width from where it was picked up (no less than THROW_MIN px, no more than
// THROW_MAX) it is off the list: it dims and says so, and letting go there hides the coin.
const RAIL = 22
const THROW = 0.4
const THROW_MIN = 110
const THROW_MAX = 180
const DIM = 0.55 // the card's opacity while it is out there
// Let go out there: it leaves the way it was heading, faster and faster (px/s²), fading.
const AWAY = 5200
// Then the list closes over its place (ms, and the curve the panels use).
const CLOSE = 260
const CLOSE_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
// What is set on a card while the list closes over it, and cleared after.
const CLOSED = ['height', 'minHeight', 'marginBottom', 'overflow', 'pointerEvents'] as const
// Hidden by its button, a card fades where it is first (ms).
const FADE = 180

// The small chart in an open row. CoinMarketCap publishes each coin's sparkline as an SVG file
// of short straight lines (the same host family as the logos; any origin may read it; 2781 is
// its id for the dollar). Only the points are taken from it: the chart is drawn here, so its
// colour, its fade and the coin on its tip are the page's own. The address is not part of
// their API and could change: then the slot stays empty.
const SPARK = 'https://s3.coinmarketcap.com/generated/sparklines/web'
const SPARK_H = 64
const SPARK_PAD = 7 // room for the coin at the ends, and above and below
const sparks = new Map<string, Promise<[number, number][]>>()
// The span every chart opens on: a day, until a chip is pressed. Then that one, for every row
// opened after, until the page is left.
let range = '1d'

/** A coin's price over the past year from this site's own route, as points like the files'. */
const yearPoints = (id: string): Promise<[number, number][]> =>
  fetch(`/api/history/${id}`)
    .then((r) => (r.ok ? (r.json() as Promise<[number, number][]>) : Promise.reject(new Error(String(r.status)))))
    .then((rows) => {
      if (rows.length < 2) throw new Error('no points')
      return rows.map(([ms, usd]): [number, number] => [ms, -usd]) // y runs downward, as in the files
    })

/** The points of a coin's chart for a span, y running downward. Kept for the page's life. */
function sparkPoints(file: string, id: string): Promise<[number, number][]> {
  const key = `${file}/${id}`
  let got = sparks.get(key)
  if (!got && file === '1y') got = yearPoints(id)
  if (!got) {
    got = fetch(`${SPARK}/${file}/2781/${id}.svg`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((svg) => {
        const pts: [number, number][] = []
        for (const [line] of svg.matchAll(/<line\b[^>]*>/g)) {
          const at = (name: string) => Number(line.match(new RegExp(`\\b${name}="([^"]+)"`))?.[1])
          if (!pts.length) pts.push([at('x1'), at('y1')])
          pts.push([at('x2'), at('y2')])
        }
        if (pts.length < 2 || pts.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) throw new Error('no points')
        return pts
      })
    sparks.set(key, got)
    got.catch(() => sparks.delete(key)) // a failure is not kept: the next opening tries again
  }
  return got
}

/**
 * Draw the chart into its slot, at the slot's own size in px (so nothing is stretched), and
 * play it in: the line runs left to right over 750ms with a gold coin riding its tip, the way
 * the logo carries one. Green if the period ended higher than it began, red if lower, a
 * little fainter towards the past. A dotted hairline marks the price the span began at (the
 * "from" figure above the chart), so the line is read against it. `still`: no motion, the finished chart at once.
 */
function drawSpark(box: HTMLElement, pts: [number, number][], still: boolean, up: boolean) {
  const w = box.clientWidth
  if (!w) return
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const px = (x: number) => SPARK_PAD + ((x - x0) / (x1 - x0 || 1)) * (w - 2 * SPARK_PAD)
  const py = (y: number) => SPARK_PAD + ((y - y0) / (y1 - y0 || 1)) * (SPARK_H - 2 * SPARK_PAD)
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(y).toFixed(1)}`).join('')
  // The row's own change decides the colour, so the chart never disagrees with the figure
  // beside it (the file's first and last points can differ from it by a hair).
  const colour = up ? '#62d67e' : '#f07b7a'
  const id = `spark-${box.dataset.id}`
  box.innerHTML = `<svg viewBox="0 0 ${w} ${SPARK_H}" width="${w}" height="${SPARK_H}" aria-hidden="true">
    <defs>
      <linearGradient id="${id}-l" gradientUnits="userSpaceOnUse" x1="0" x2="${w}" y1="0" y2="0"><stop offset="0" stop-color="${colour}" stop-opacity="0.6"/><stop offset="1" stop-color="${colour}"/></linearGradient>
      <linearGradient id="${id}-a" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="${SPARK_H}"><stop offset="0" stop-color="${colour}" stop-opacity="0.1"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></linearGradient>
    </defs>
    <line x1="${SPARK_PAD}" x2="${w - SPARK_PAD}" y1="${py(pts[0][1]).toFixed(1)}" y2="${py(pts[0][1]).toFixed(1)}" stroke="#fff" stroke-opacity="0.26" stroke-width="1" stroke-dasharray="0.1 5" stroke-linecap="round"/>
    <path data-area d="${d}L${px(x1).toFixed(1)} ${SPARK_H}L${px(x0).toFixed(1)} ${SPARK_H}Z" fill="url(#${id}-a)"/>
    <path data-line d="${d}" fill="none" stroke="url(#${id}-l)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
    <g data-coin><circle r="7.5" fill="#f1d894" opacity="0.14"/><circle r="3.4" fill="#f1d894" stroke="#d2a24c" stroke-width="1.2"/></g>
  </svg>`
  const line = box.querySelector<SVGPathElement>('[data-line]')
  const area = box.querySelector<SVGPathElement>('[data-area]')
  const coin = box.querySelector<SVGGElement>('[data-coin]')
  if (!line || !area || !coin) return
  const len = line.getTotalLength()
  const set = (t: number) => {
    line.style.strokeDasharray = `${len}`
    line.style.strokeDashoffset = `${len * (1 - t)}`
    area.style.opacity = `${t * t}`
    const at = line.getPointAtLength(len * t)
    coin.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`)
  }
  if (still) return set(1)
  const start = performance.now()
  const step = (now: number) => {
    if (!line.isConnected) return // drawn again, or the row is gone
    const t = Math.min(1, (now - start) / 750)
    set(1 - (1 - t) ** 3) // fast, then easing in to the end
    if (t < 1) requestAnimationFrame(step)
  }
  set(0)
  requestAnimationFrame(step)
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
  startX: number
  startY: number
  startScroll: number // the page's scroll when the card was picked up
  clientX: number // where the pointer is now, in the window
  clientY: number
  tops: number[] // each row's top, relative to the list
  seen: number[] // the rows that are on the page (not hidden), by index, top to bottom
  height: number
  reach: number // how far sideways is off the list, px
  out: boolean // held out there now
  gone: number // let go out there: -1 or 1, the side it leaves by; 0 otherwise
  target: number
  priceEl: HTMLElement | null
  noteEl: HTMLElement | null
  capEl: HTMLElement | null
  said: HTMLElement | null // where "let go to hide" is written now
  priceHtml: string
  noteColor: string
  shown: number // the price on screen, easing toward `goal`
  goal: number
  to: number // where the pointer wants the card, px from its slot
  toX: number
  y: number // where the card is, and how fast it is going
  vy: number
  x: number
  vx: number
  o: number // its opacity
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
 * Let go and it springs back. Nothing is reordered.
 *
 * And drag-to-hide: carried off either side of the list and let go there, the card leaves and
 * the list closes over it; the x beside a card and the Hide button in an open row's panel (both
 * `[data-hide]`) do the same. The coin is hidden in this browser (hidden.tsx) until it is asked back: from the
 * row of hidden coins above the list, or by searching for it.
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

  useEffect(() => {
    const ol = ref.current
    if (!ol) return

    let press: { li: HTMLLIElement; i: number; x: number; y: number; touch: boolean } | null = null
    let hold = 0 // the timer of a touch that may become a pick-up
    let drag: Drag | null = null
    let closing = 0 // the timer of a list closing over a card that is leaving it
    let leaving: HTMLLIElement | null = null // a card on its way out by the Hide button
    // The click that ends a drag lands on the row: it must not open it.
    let dragged = false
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
    // Write a row's change: what it is over, the percent, the arrow's turn and the colour.
    const setChange = (li: HTMLLIElement, over: string, pct: number) => {
      const note = li.querySelector<HTMLElement>('[data-flip-note]')
      const word = note?.querySelector('[data-change-over]')
      const figure = note?.querySelector('[data-change]')
      if (!note || !word || !figure) return
      word.textContent = over
      figure.textContent = `${Math.abs(pct).toFixed(2)}%`
      note.querySelector('svg')?.classList.toggle('rotate-90', !rising(pct))
      note.style.color = rising(pct) ? '#62d67e' : '#f07b7a'
    }
    /** Back to the change the row shows shut. */
    const homeChange = (li: HTMLLIElement) => {
      const home = coins[Number(li.dataset.i)]?.home
      if (home) setChange(li, ...home)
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
      const pct = coin?.changes[file]
      // The change over the span, and beside the chips the price the span began at: today's
      // price with the change undone.
      const show = (pct: number) => {
        setChange(li, SPANS[file] ?? file, pct)
        const from = li.querySelector('[data-from]')
        if (from && coin && pct > -100) from.textContent = price(coin.price / (1 + pct / 100))
      }
      if (pct !== undefined) show(pct)
      for (const chip of li.querySelectorAll('[data-range]')) chip.setAttribute('aria-pressed', String(chip.getAttribute('data-range') === file))
      sparkPoints(file, id).then(
        (pts) => {
          if (!li.hasAttribute('data-open') || box.dataset.want !== file) return
          // (y is minus the price, so the ratio of the two is the ratio of the prices.)
          const change = pct ?? (pts[pts.length - 1][1] / pts[0][1] - 1) * 100
          if (pct === undefined) show(change)
          drawSpark(box, pts, still, change >= 0)
        },
        () => box.dataset.want === file && box.replaceChildren(),
      )
    }

    const open = (li: HTMLLIElement | null) => {
      const was = ol.querySelector<HTMLLIElement>('li[data-open]')
      // Where the page goes so that the row being opened sits just under the header, with
      // its whole panel in view. Measured before anything changes: an open row above this one
      // is about to shut, and takes its panel's height out from over it.
      let top: number | null = null
      if (li && li !== was) {
        const above = was && was.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_FOLLOWING
        const lost = above ? (was.querySelector<HTMLElement>('[data-detail]')?.offsetHeight ?? 0) : 0
        const bar = document.querySelector<HTMLElement>('.topbar')?.offsetHeight ?? 0
        top = window.scrollY + li.getBoundingClientRect().top - lost - bar - UNDER
      }
      if (was) {
        was.removeAttribute('data-open')
        homeChange(was)
        was.querySelector('[data-row]')?.setAttribute('aria-expanded', 'false')
      }
      if (li && li !== was) {
        li.setAttribute('data-open', '')
        li.querySelector('[data-row]')?.setAttribute('aria-expanded', 'true')
        spark(li)
      }
      if (!was && !li) return
      // The coin on the logo's head becomes the open row's coin, and goes back when it shuts.
      const now = ol.querySelector<HTMLLIElement>('li[data-open]')
      capyHolds(now ? Number(now.dataset.id) : null)
      followGlass(ol)
      setTimeout(retake, 320)
      if (top !== null) window.scrollTo({ top, behavior: still ? 'instant' : 'smooth' })
    }

    // What letting go will do, written on the held card while it is off the list (`el`), and
    // taken off again (null). On the end of the card that is still in the window: under the
    // name when it is carried right, under the price when left.
    const say = (d: Drag, el: HTMLElement | null) => {
      if (d.said) {
        readout(d.said, null)
        d.said.style.color = d.said === d.noteEl ? d.noteColor : ''
      }
      d.said = el
      if (!el) return
      readout(el, 'let go to hide')
      el.style.color = 'rgb(255 255 255 / 0.92)'
    }

    const finish = (d: Drag) => {
      drag = null
      say(d, null)
      d.li.style.transform = ''
      d.li.style.transformOrigin = ''
      d.li.style.transition = ''
      d.li.style.opacity = ''
      d.li.removeAttribute('data-flip-drag')
      if (d.priceEl) d.priceEl.innerHTML = d.priceHtml
      retake()
    }

    // A card let go off the side has left: the list closes over its place, and then the
    // coin is hidden (a style rule, hidden.tsx) and the card is as it was, for when it is
    // shown again. The cards below slide up by CSS, which the glass is told nothing of:
    // `followGlass` measures them until they are at rest.
    const closeOver = (li: HTMLLIElement, done: () => void) => {
      const put = () => {
        for (const p of CLOSED) li.style[p] = ''
        hide(Number(li.dataset.id))
        done()
      }
      if (still) return put()
      li.style.opacity = '0'
      li.style.pointerEvents = 'none'
      li.style.overflow = 'hidden'
      li.style.minHeight = '0'
      li.style.height = `${li.offsetHeight}px`
      void li.offsetHeight // the height to close from is in place before the transition is
      li.style.transition = `height ${CLOSE}ms ${CLOSE_EASE}, margin-bottom ${CLOSE}ms ${CLOSE_EASE}`
      li.style.height = '0px'
      // The gap that was under it goes too (taken off whatever margin the row has).
      const gap = parseFloat(getComputedStyle(ol).rowGap) || 0
      li.style.marginBottom = `${parseFloat(getComputedStyle(li).marginBottom) - gap}px`
      followGlass(ol)
      closing = window.setTimeout(put, CLOSE + 20)
    }

    // The same by the x beside a card or the panel's Hide button (`[data-hide]`): the card fades where it is, its
    // panel shutting, and the list closes over it.
    const dismiss = (li: HTMLLIElement) => {
      if (drag || leaving) return
      leaving = li
      capyCatches(Number(li.dataset.id))
      // By the x beside a shut card, whatever card is open stays open.
      if (li.hasAttribute('data-open')) open(null)
      const done = () => {
        li.style.transition = li.style.opacity = li.style.transform = ''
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
      const toY = d.released ? 0 : d.to
      const toX = d.released ? 0 : d.toX
      const toS = d.released ? 1 : LIFT
      const { k, c } = d.released ? HOME : FOLLOW
      // Four small steps a frame keep the stiff spring stable.
      const h = dt / 4
      for (let n = 0; n < 4; n++) {
        if (d.gone) {
          // Thrown: no spring, it keeps going the way it left, and where it was up the list.
          d.vx += d.gone * AWAY * h
        } else {
          d.vy += (-k * (d.y - toY) - c * d.vy) * h
          d.vx += (-k * (d.x - toX) - c * d.vx) * h
        }
        d.y += d.vy * h
        d.x += d.vx * h
        d.vs += (-SCALE.k * (d.s - toS) - SCALE.c * d.vs) * h
        d.s += d.vs * h
      }
      // It leans into its motion up and down; sideways it is carried flat, and tips only as it is thrown.
      const lean = still ? 0 : Math.max(-MAX_TILT, Math.min(MAX_TILT, d.vy * TILT)) + (d.gone ? Math.max(-4, Math.min(4, d.vx * 0.0016)) : 0)
      d.rot += (lean - d.rot) * Math.min(1, dt * 14)
      d.li.style.transform = `translate3d(${d.x.toFixed(2)}px, ${d.y.toFixed(2)}px, 0) rotate(${d.rot.toFixed(3)}deg) scale(${d.s.toFixed(4)})`
      // Dim while it is held off the list; fading out once it is thrown.
      const toO = d.gone ? 0 : d.out ? DIM : 1
      d.o += (toO - d.o) * Math.min(1, dt * (d.gone ? 9 : 14))
      d.li.style.opacity = d.o > 0.995 ? '' : d.o.toFixed(3)
      // Out of the frame loop, but still the drag: nothing else is picked up until it is over.
      if (d.gone && d.o < 0.02) return closeOver(d.li, () => finish(d))

      // The number eases toward its goal: it ticks, not jumps.
      d.shown += (d.goal - d.shown) * Math.min(1, dt * 14)
      if (Math.abs(d.goal - d.shown) < d.goal * 0.0005) d.shown = d.goal
      if (d.priceEl) d.priceEl.textContent = price(d.shown)

      const home = Math.abs(d.y) < 0.25 && Math.abs(d.vy) < 4 && Math.abs(d.x) < 0.25 && Math.abs(d.vx) < 4 && Math.abs(d.s - 1) < 0.002 && d.o > 0.995 && d.shown === d.goal
      if (d.released && home) return finish(d)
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
      d.goal = t === d.i ? self.price : flipPrice(self.price, self.cap, other.cap)
      if (!d.noteEl) return
      if (t === d.i) {
        readout(d.noteEl, null)
        d.noteEl.style.color = d.noteColor
      } else {
        all[t]?.setAttribute('data-flip-target', '')
        readout(d.noteEl, `${multiple(self.cap, other.cap)} · at ${other.symbol} cap`)
        d.noteEl.style.color = other.cap >= self.cap ? '#62d67e' : '#f07b7a'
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
      const own = coins[p.i]?.price ?? 0
      const width = p.li.offsetWidth
      drag = {
        li: p.li,
        i: p.i,
        startX: p.x,
        startY: p.y,
        startScroll: window.scrollY,
        clientX: p.x,
        clientY: p.y,
        tops: all.map((li) => li.offsetTop),
        // A hidden row has no place on the page: the card is never over it.
        seen: all.flatMap((li, i) => (li.offsetParent ? [i] : [])),
        height: p.li.offsetHeight,
        reach: Math.max(THROW_MIN, Math.min(THROW_MAX, width * THROW)),
        out: false,
        gone: 0,
        target: p.i,
        priceEl,
        noteEl,
        capEl: p.li.querySelector<HTMLElement>('[data-flip-cap]'),
        said: null,
        priceHtml: priceEl?.innerHTML ?? '',
        noteColor: noteEl?.style.color ?? '',
        shown: own,
        goal: own,
        to: 0,
        toX: 0,
        y: 0,
        vy: 0,
        x: 0,
        vx: 0,
        o: 1,
        s: 1,
        vs: 0,
        rot: 0,
        released: false,
        last: performance.now(),
        raf: 0,
      }
      // Pivot on the point the card is held by, so the lean reads as a held object's.
      p.li.style.transformOrigin = `${p.x - p.li.getBoundingClientRect().left}px 50%`
      p.li.style.transition = 'none'
      p.li.setAttribute('data-flip-drag', '')
      document.documentElement.setAttribute('data-flipping', '')
      drag.raf = requestAnimationFrame(frame)
    }

    // Let go: the spring takes the card home from wherever it is, at whatever speed it has.
    const release = () => {
      if (!drag || drag.released) return
      const d = drag
      d.released = true
      rows()[d.target]?.removeAttribute('data-flip-target')
      d.goal = coins[d.i]?.price ?? d.goal
      say(d, null)
      if (d.noteEl) {
        readout(d.noteEl, null)
        d.noteEl.style.color = d.noteColor
      }
      document.documentElement.removeAttribute('data-flipping')
      dragged = true
      setTimeout(() => (dragged = false), 0)
      // Let go off the list: the card is thrown the way it was carried, and the logo catches
      // its coin.
      if (d.out) {
        d.gone = d.toX < 0 ? -1 : 1
        capyCatches(Number(d.li.dataset.id))
        if (still) {
          cancelAnimationFrame(d.raf)
          closeOver(d.li, () => finish(d))
        }
        return
      }
      // The coin on the logo's head hops: it felt the drop.
      playCapy('land')
      if (still) {
        d.y = d.vy = d.x = d.vx = d.vs = 0
        d.s = d.o = 1
        d.shown = d.goal
      }
    }

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary || drag || leaving) return
      const li = (e.target as Element).closest<HTMLLIElement>('li[data-i]')
      if (!li || (e.target as Element).closest('[data-detail]')) return
      press = { li, i: Number(li.dataset.i), x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }
      clearTimeout(hold)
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
      let dy = d.clientY - d.startY + (window.scrollY - d.startScroll)
      // Rubber band past either end of the list.
      const min = d.tops[d.seen[0]] - d.tops[d.i]
      const max = d.tops[d.seen[d.seen.length - 1]] - d.tops[d.i]
      if (dy < min) dy = min + (dy - min) * RUBBER
      if (dy > max) dy = max + (dy - max) * RUBBER
      d.to = dy
      // Sideways, past the rail's slack.
      const dx = d.clientX - d.startX
      d.toX = Math.sign(dx) * Math.max(0, Math.abs(dx) - RAIL)
      const out = Math.abs(dx) > d.reach
      if (out !== d.out) {
        d.out = out
        // Off the list it is over no row: its own price, and what letting go will do.
        if (out) setTarget(d.i)
        say(d, out ? (dx > 0 ? d.capEl : d.noteEl) : null)
      }
      if (out) return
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
      drag.clientX = e.clientX
      drag.clientY = e.clientY
      aim(drag)
    }

    const onUp = () => {
      clearTimeout(hold)
      press = null
      release()
    }

    // A finger holding a card must not also scroll the page. `touch-action` cannot say so:
    // it is read when the finger lands, before anyone knows this is a pick-up. Cancelling
    // the touch's moves does it (the listener is not passive).
    const onTouchMove = (e: TouchEvent) => {
      if (drag && !drag.released && e.cancelable) e.preventDefault()
    }
    // A long press is also how a phone opens its menu for the image under the finger.
    const onMenu = (e: MouseEvent) => {
      if (press?.touch || drag) e.preventDefault()
    }

    const onClick = (e: MouseEvent) => {
      if (dragged) return
      const target = e.target as Element
      const row = target.closest('[data-row]')
      if (row) return open(row.closest<HTMLLIElement>('li[data-i]'))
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
    const stillOpen = ol.querySelector<HTMLLIElement>('li[data-open]')
    if (stillOpen) spark(stillOpen)

    // Coins were hidden or shown again (hidden.tsx): rows came or went, and the glass on
    // the rest has moved without being told.
    const onHidden = () => {
      followGlass(ol)
      setTimeout(retake, 80)
    }

    ol.addEventListener('pointerdown', onDown)
    ol.addEventListener('click', onClick)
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
        // One thrown off and still on its way out is hidden now, without the rest of the show.
        cancelAnimationFrame(drag.raf)
        clearTimeout(closing)
        for (const p of CLOSED) drag.li.style[p] = ''
        if (drag.gone) hide(Number(drag.li.dataset.id))
        finish(drag)
      }
      if (leaving) {
        clearTimeout(closing)
        for (const p of CLOSED) leaving.style[p] = ''
        leaving.style.transition = leaving.style.opacity = leaving.style.transform = ''
        hide(Number(leaving.dataset.id))
      }
      window.removeEventListener(HIDDEN_EVENT, onHidden)
      ol.removeEventListener('pointerdown', onDown)
      ol.removeEventListener('click', onClick)
      ol.removeEventListener('keydown', onKey)
      ol.removeEventListener('dragstart', onDragStart)
      ol.removeEventListener('touchmove', onTouchMove)
      ol.removeEventListener('contextmenu', onMenu)
      clearTimeout(hold)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [coins])

  return (
    <ol ref={ref} className="flex flex-col gap-4">
      {children}
    </ol>
  )
}
