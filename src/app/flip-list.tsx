'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

import { LIGHT } from '@/components/liquid-glass/engine'
import { followGlass } from '@/components/liquid-glass/glass-layer'
import { flipPrice, multiple } from '@/lib/flip'
import { fit, linePath, marks, nearest, prices, smoothPath, yearAgo } from '@/lib/chart'
import { cap, percent, price, rising, when } from '@/lib/format'
import { BACK, DEG_PER_PX, at, plan, speed } from '@/lib/spin'

import { capyCatches, capyHolds, playCapy } from './capy-motion'
import { HIDDEN_EVENT, hide } from './hidden'
import { moveKept, unkeep } from './kept'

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
// A hidden card fades, then the list closes over its place (ms, and the curve the panels use).
const CLOSE = 260
const CLOSE_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
// What is set on a card while the list closes over it, and cleared after.
const CLOSED = ['height', 'minHeight', 'marginBottom', 'overflow', 'pointerEvents'] as const
// The fade (ms).
const FADE = 180

// The small chart in an open row. CoinMarketCap publishes each coin's sparkline as an SVG file
// of short straight lines (the same host family as the logos; any origin may read it; 2781 is
// its id for the dollar). Only the points are taken from it: the chart is drawn here, so its
// colour, its fade and the coin on its tip are the page's own. The address is not part of
// their API and could change: then the slot stays empty.
const SPARK = 'https://s3.coinmarketcap.com/generated/sparklines/web'
const SPARK_PAD = 15 // above and below the line: room for the dot's ring at a high or a low
const SPARK_LEFT = 2
// What is under the line fades out over this much (px) at the chart's left end: a ground
// with no edges, not a box. It is a field of fine dots in the line's colour, only under the
// line (the line is its top edge) and thinning toward the bottom, over the faintest wash of
// the colour. Dots across the whole slot, in white, read as noise on the near-black open
// card, and a halo round the line as a smudge.
const SPARK_EDGE = 30
// At the right it is the last few px only: the ground runs up to the middle of the dot at the
// line's end, and stops there.
const SPARK_END = 4
// A line of more points than this is a shape of its own, and is not smoothed (a week has 167).
const SPARK_DENSE = 80
// The tag with the price now, at the chart's right edge: its height, the room either side of
// its text, a character's width (11px mono) and the gap between the line's end and it.
const TAG_H = 19
const TAG_PAD = 6
const TAG_CH = 6.6
const TAG_GAP = 14
// The span's high and low, each a bead on the line with its price beside it (lib/chart.ts,
// `marks`): a character's width (10px mono), and how far the price's baseline is above a high
// and below a low. Both fit in the room SPARK_PAD keeps above and below the line.
const MARK_CH = 6.2 // 6px a character, and the 0.02em the card's other small mono text is set with
const MARK_OVER = 6
const MARK_UNDER = 13
// One span's chart fading into the next (ms).
const SWAP = 200
// Reading the chart at a point (see `drawSpark`). A finger starts to once it has moved this
// far sideways (px), or rested this long (ms): a swipe up or down is the page scrolling.
const SCRUB_SLOP = 4
const SCRUB_HOLD = 140
// How long each chart file's span is (ms): the files give no times, only a shape.
const DAY = 864e5
const SPAN_MS: Record<string, number> = { '1d': DAY, '7d': 7 * DAY, '30d': 30 * DAY }
// The least time between two ticks of the phone's vibration (ms), where it has one.
const TICK_EVERY = 30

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
let drawn = 0
// What reads each slot's chart at a point: the latest drawing's (see `drawSpark`), called with
// where the pointer is across the window, or null when it has gone. The slot's listeners are
// put on once and outlive every drawing in it.
const scrubs = new WeakMap<HTMLElement, (clientX: number | null) => void>()
const wired = new WeakSet<HTMLElement>()
let ticked = 0

/** The points of a chart, as far as they can be read: see `drawSpark`. */
type Reading = {
  /** The price at each point, or null where the file's scale cannot be told (lib/chart.ts). */
  prices: number[] | null
  /** When each point was (ms). */
  times: number[]
  span: string
}

/**
 * Lets the chart in `box` be read at a point. A mouse reads it by moving over it. A finger
 * reads it by pressing and dragging sideways: the slot is `touch-action: pan-y`
 * (globals.css), so a drag up or down still scrolls the page, and cancels this.
 */
function wireScrub(box: HTMLElement) {
  if (wired.has(box)) return
  wired.add(box)
  const go = (x: number | null) => scrubs.get(box)?.(x)
  let touch: { id: number; x: number; y: number; on: boolean; timer: number } | null = null
  const end = () => {
    if (!touch) return
    clearTimeout(touch.timer)
    touch = null
    go(null)
  }
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return
    end()
    const t = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, timer: 0 }
    t.timer = window.setTimeout(() => {
      t.on = true
      go(t.x)
    }, SCRUB_HOLD)
    touch = t
    // Held, so the drag can run past the chart's ends.
    box.setPointerCapture(e.pointerId)
  })
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') return go(e.clientX)
    if (!touch || e.pointerId !== touch.id) return
    const dx = Math.abs(e.clientX - touch.x)
    if (!touch.on && dx > SCRUB_SLOP && dx > Math.abs(e.clientY - touch.y)) {
      clearTimeout(touch.timer)
      touch.on = true
    }
    if (touch.on) go(e.clientX)
  })
  box.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && go(null))
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) box.addEventListener(name, end)
}
const sparks = new Map<string, Promise<[number, number][]>>()
// The span every chart opens on: the header's period (a row on 7D showed a week's line and
// figure, and opened on a day's), or a day where there is no chart of it (1H). Then, once a
// chip is pressed, that one, for every row opened after, until the header's period changes.
// One way only: a card's chip is that coin's chart, and never the header's period.
let range = '1d'
// The header's period as last seen (a row's `home`: 1H, 24H, 7D, 1Y), and the span for each.
let header = ''
const OPENS: Record<string, string> = { '7D': '7d', '1Y': '1y' }

// What each coin cost a year ago, by id, for the change over a year (the list has no such
// figure). Only for a coin whose points do go back a year (lib/chart.ts, `yearAgo`).
const yearsAgo = new Map<string, number>()

/** A coin's price over the past year from this site's own route, as points like the files'. */
const yearPoints = (id: string): Promise<[number, number][]> =>
  fetch(`/api/history/${id}`)
    .then((r) => (r.ok ? (r.json() as Promise<[number, number][]>) : Promise.reject(new Error(String(r.status)))))
    .then((rows) => {
      if (rows.length < 2) throw new Error('no points')
      const ago = yearAgo(rows)
      if (ago) yearsAgo.set(id, ago)
      return rows.map(([ms, usd]): [number, number] => [ms, -usd]) // y runs downward, as in the files
    })

/**
 * A row's change over the past year, percent: its price now (`data-price`, which React keeps
 * to the list's latest) against a year ago. Null until that coin's year has been fetched
 * (`sparkPoints('1y', id)`), and for a coin not yet a year old.
 */
export function yearChange(li: HTMLElement): number | null {
  const ago = yearsAgo.get(li.dataset.id ?? '')
  const now = Number(li.dataset.price)
  return ago && now > 0 ? (now / ago - 1) * 100 : null
}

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
 * The points of a coin's chart for a span, y running downward. Kept for the page's life, and
 * shared with the small chart on each shut row (mini-spark.tsx): a row that has shown its
 * own opens with its chart already here.
 */
export function sparkPoints(file: string, id: string): Promise<[number, number][]> {
  const key = `${file}/${id}`
  let got = sparks.get(key)
  if (!got) {
    // A year's are kept like the files': left out of the map, a coin's year was asked for
    // again each time its chart was shown (the row's small one, then the card's, then every
    // press of 1Y).
    got =
      file === '1y'
        ? yearPoints(id)
        : fetch(`${SPARK}/${file}/2781/${id}.svg`)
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
 * Draw the chart into its slot, at the slot's own size in px (so nothing is stretched). Green
 * if the period ended higher than it began, red if lower, a full 3px line with a soft light
 * of its own colour round it, over a faint field of dots that fades out at its edges. A line of few points is smoothed (lib/chart.ts: no peak or dip
 * is added); one of many is drawn as it is.
 *
 * The end of the line is the price now, and three things say so together: a dot in the
 * line's colour inside a ring, with a second ring that spreads and fades (globals.css, `.spark-halo`), a dashed
 * guide through it across the chart, and at the right edge a tag with the price (`now`), in
 * room kept for it so the line never runs under it. The tag is level with the dot, but stays
 * whole when the dot is at the very top or bottom.
 *
 * The span's high and low are marked where they can be told (`read.prices`; not on a pegged
 * coin's line, which is no measure of anything): a small white bead on the line and the price
 * in small figures, over the high and under the low. Each comes up as the line is drawn past
 * it. No letters: a figure on a peak is its height. While the chart is read at a point they
 * stay as landmarks, and one steps aside only when the reading would be written over it.
 *
 * The first chart in a slot is played in: the line runs left to right over 750ms with the
 * dot on its tip, and the guide and the tag come up as it arrives. One that takes another's
 * place (another span) fades in over it. `still`: no motion, the finished chart at once.
 *
 * The chart can be read at a point (`wireScrub`): a hairline and a dot go to the point of the
 * line nearest the pointer, with when it was above them; the line past it dims; and the
 * guide and the tag go to that point and say its price. Where the prices cannot be told
 * (`read.prices` null) the tag stays on the price now. A phone that can vibrate ticks from
 * point to point. When the pointer goes, the chart is as it was.
 */
function drawSpark(box: HTMLElement, pts: [number, number][], still: boolean, up: boolean, now: string, calm: boolean, read: Reading) {
  const w = box.clientWidth
  const h = box.clientHeight
  if (!w || !h) return
  const tag = Math.round(now.length * TAG_CH + 2 * TAG_PAD)
  const right = w - tag - TAG_GAP // where the line ends
  // A price that did not move at all is a line across the middle (`fit`).
  // `calm`, a coin pegged to a currency: its line is kept to the middle of the chart. The
  // file is only a shape, and at full height a move of 0.03% was drawn as a spike.
  const pad = calm ? h * 0.36 : SPARK_PAD
  const at = fit(pts, SPARK_LEFT, right, pad, h - pad)
  const d = pts.length > SPARK_DENSE ? linePath(at) : smoothPath(at)
  const [ex, ey] = at[at.length - 1]
  const ty = Math.max(TAG_H / 2, Math.min(h - TAG_H / 2, ey))
  // The row's own change decides the colour, so the chart never disagrees with the figure
  // beside it (the file's first and last points can differ from it by a hair).
  const colour = up ? '#14c94d' : '#ff4a4d'
  const ends = read.prices && !calm ? marks(at, (i) => price(read.prices![i]).length * MARK_CH, right, MARK_OVER, MARK_UNDER) : []
  // Each drawing has its own names for its gradients: two are in the slot during a fade.
  const id = `spark-${box.dataset.id}-${++drawn}`
  const old = box.querySelectorAll('svg')
  // The line that said an earlier chart could not be had (`spark`, below).
  box.querySelector(':scope > p')?.remove()
  box.insertAdjacentHTML(
    'beforeend',
    `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
    <defs>
      <linearGradient id="${id}-a" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${SPARK_PAD}" y2="${h}"><stop offset="0" stop-color="${colour}" stop-opacity="0.13"/><stop offset="0.6" stop-color="${colour}" stop-opacity="0.04"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></linearGradient>
      <pattern id="${id}-g" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="0.8" fill="${colour}"/></pattern>
      <linearGradient id="${id}-y" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${SPARK_PAD}" y2="${h}"><stop offset="0" stop-color="#fff" stop-opacity="0.7"/><stop offset="0.75" stop-color="#fff" stop-opacity="0.18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="${id}-my" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#${id}-y)"/></mask>
      <linearGradient id="${id}-x" gradientUnits="userSpaceOnUse" x1="0" x2="${right.toFixed(1)}" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${(SPARK_EDGE / right).toFixed(3)}" stop-color="#fff"/><stop offset="${(1 - SPARK_END / right).toFixed(3)}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="${id}-mx" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${right.toFixed(1)}" height="${h}" fill="url(#${id}-x)"/></mask>
      <clipPath id="${id}-c"><rect data-clip x="-20" y="-20" width="${w + 40}" height="${h + 40}"/></clipPath>
    </defs>
    <g mask="url(#${id}-mx)">
      <g data-area>
        <path d="${d}L${ex.toFixed(1)} ${h}L${at[0][0].toFixed(1)} ${h}Z" fill="url(#${id}-a)"/>
        <g mask="url(#${id}-my)"><path d="${d}L${ex.toFixed(1)} ${h}L${at[0][0].toFixed(1)} ${h}Z" fill="url(#${id}-g)"/></g>
      </g>
    </g>
    <g data-live>
      <line x1="${SPARK_LEFT}" x2="${w - tag - 3}" y1="${ey.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${colour}" stroke-opacity="0.38" stroke-width="1" stroke-dasharray="2 4" stroke-linecap="round"/>
      <rect x="${w - tag}" y="${(ty - TAG_H / 2).toFixed(1)}" width="${tag}" height="${TAG_H}" rx="5" fill="${colour}"/>
      <text class="font-mono" x="${w - tag / 2}" y="${(ty + 3.9).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="#08110b">${now}</text>
    </g>
    <path data-ghost d="${d}" fill="none" stroke="${colour}" stroke-opacity="0.3" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" style="display:none"/>
    <g clip-path="url(#${id}-c)"><path data-line d="${d}" fill="none" stroke="${colour}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" /></g>
    <g data-tip><circle class="spark-halo" r="5" fill="${colour}"/><circle r="9.5" fill="${colour}" fill-opacity="0.16" stroke="${colour}" stroke-opacity="0.5" stroke-width="1.25"/><circle r="5" fill="${colour}"/></g>
${ends
      .map(
        (m) =>
          // The low's figure lies on the dots under the line: an edge in the card's own colour
          // keeps them off it.
          `<g data-mark style="opacity:0${still ? '' : ';transition:opacity 220ms ease'}">${m.bead ? `<circle cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="1.75" fill="#fff" fill-opacity="0.92"/>` : ''}<text class="font-mono" x="${m.cx.toFixed(1)}" y="${m.base.toFixed(1)}" text-anchor="middle" font-size="10" letter-spacing="0.02em" fill="#fff" fill-opacity="0.62"${m.high ? '' : ' stroke="#0a0b10" stroke-width="3" stroke-linejoin="round" paint-order="stroke"'}>${price(read.prices![m.i])}</text></g>`,
      )
      .join('')}
    <g data-scrub style="display:none">
      <line data-hair y1="15" y2="${h}" stroke="#fff" stroke-opacity="0.3" stroke-width="1"/>
      <circle data-dot r="5" fill="${colour}" stroke="#0d0f14" stroke-width="2"/>
      <text data-when class="font-mono" y="9.5" text-anchor="middle" font-size="10" letter-spacing="0.02em" fill="#fff" fill-opacity="0.62"></text>
    </g>
  </svg>`,
  )
  const svg = box.lastElementChild as SVGSVGElement
  const line = svg.querySelector<SVGPathElement>('[data-line]')
  const area = svg.querySelector<SVGGElement>('[data-area]')
  const tip = svg.querySelector<SVGGElement>('[data-tip]')
  const live = svg.querySelector<SVGGElement>('[data-live]')
  if (!line || !area || !tip || !live) return
  const flags = [...svg.querySelectorAll<SVGGElement>('[data-mark]')]
  const len = line.getTotalLength()
  let whole = false // the line has been played in: it can be read
  const set = (t: number) => {
    whole = t === 1
    line.style.strokeDasharray = `${len}`
    line.style.strokeDashoffset = `${len * (1 - t)}`
    area.style.opacity = `${t * t}`
    const p = t === 1 ? { x: ex, y: ey } : line.getPointAtLength(len * t)
    tip.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`)
    // The guide and the tag are the price now: they come up as the line gets there.
    live.style.opacity = `${Math.max(0, (t - 0.75) / 0.25)}`
    // And each mark as the line passes its point.
    flags.forEach((el, k) => (el.style.opacity = p.x >= ends[k].x - 0.5 ? '1' : '0'))
  }
  // Reading it at a point.
  const mark = svg.querySelector<SVGGElement>('[data-scrub]')
  const hair = svg.querySelector('[data-hair]')
  const dot = svg.querySelector('[data-dot]')
  const stamp = svg.querySelector('[data-when]')
  const ghost = svg.querySelector<SVGPathElement>('[data-ghost]')
  const clip = svg.querySelector('[data-clip]')
  const [guide, plate, figure] = [live.querySelector('line'), live.querySelector('rect'), live.querySelector('text')]
  if (mark && hair && dot && stamp && ghost && clip && guide && plate && figure) {
    const xs = at.map((p) => p[0])
    /** The guide and the tag, level with y and saying `text`. */
    const say = (y: number, text: string) => {
      const width = Math.round(text.length * TAG_CH + 2 * TAG_PAD)
      const mid = Math.max(TAG_H / 2, Math.min(h - TAG_H / 2, y))
      guide.setAttribute('y1', y.toFixed(1))
      guide.setAttribute('y2', y.toFixed(1))
      guide.setAttribute('x2', String(w - width - 3))
      plate.setAttribute('x', String(w - width))
      plate.setAttribute('y', (mid - TAG_H / 2).toFixed(1))
      plate.setAttribute('width', String(width))
      figure.setAttribute('x', String(w - width / 2))
      figure.setAttribute('y', (mid + 3.9).toFixed(1))
      figure.textContent = text
    }
    let on = -1
    scrubs.set(box, (clientX) => {
      if (!svg.isConnected) return
      if (clientX === null || !whole) {
        if (on < 0) return
        on = -1
        mark.style.display = ghost.style.display = 'none'
        clip.setAttribute('width', String(w + 40))
        tip.style.opacity = ''
        for (const el of flags) el.style.opacity = '1'
        return say(ey, now)
      }
      const i = nearest(xs, clientX - box.getBoundingClientRect().left)
      if (i === on) return
      const t = performance.now()
      if (on >= 0 && !still && t - ticked >= TICK_EVERY && 'vibrate' in navigator) {
        ticked = t
        navigator.vibrate(3)
      }
      on = i
      const [x, y] = at[i]
      mark.style.display = ghost.style.display = ''
      hair.setAttribute('x1', x.toFixed(1))
      hair.setAttribute('x2', x.toFixed(1))
      dot.setAttribute('cx', x.toFixed(1))
      dot.setAttribute('cy', y.toFixed(1))
      const label = when(read.times[i], read.span, Date.now())
      const half = (label.length * MARK_CH) / 2 + 2
      stamp.textContent = label
      const sx = Math.max(half, Math.min(right - half, x))
      stamp.setAttribute('x', sx.toFixed(1))
      // A mark steps aside for the reading: the high's price when the time would be written
      // over it (both are in the room above the line), the low's when the hairline crosses it.
      flags.forEach((el, k) => {
        const m = ends[k]
        el.style.opacity = (m.high ? Math.abs(sx - m.cx) < half + m.half + 4 : Math.abs(x - m.cx) < m.half + 4) ? '0' : '1'
      })
      // The line is whole up to the point, and a ghost of itself past it.
      clip.setAttribute('width', (x + 20).toFixed(1))
      tip.style.opacity = '0.3'
      if (read.prices) say(y, price(read.prices[i]))
    })
    wireScrub(box)
  }
  if (old.length) {
    set(1)
    for (const o of old) {
      if (still) o.remove()
      else o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SWAP, easing: 'ease', fill: 'forwards' }).finished.then(() => o.remove(), () => o.remove())
    }
    if (!still) svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: SWAP, easing: 'ease' })
    return
  }
  if (still) return set(1)
  const start = performance.now()
  const step = (at: number) => {
    if (!line.isConnected) return // drawn again, or the row is gone
    const t = Math.min(1, (at - start) / 750)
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

  // The list has come back from the server. If that was for kept cards that were dragged into
  // a new order, they are in that order in the page now: the offsets that held them there
  // until then (`data-sorted`, below) go, before the paint, so nothing is seen to move.
  useLayoutEffect(() => {
    for (const li of ref.current?.querySelectorAll<HTMLLIElement>('li[data-sorted]') ?? []) {
      li.style.transition = li.style.transform = ''
      li.removeAttribute('data-sorted')
    }
  }, [coins])

  // The line between the kept coins and the list (`data-kept-line`, coin-list.tsx) is there
  // only while there is a card in view on both sides of it: the coins hidden in this browser
  // (hidden.tsx) are known only here. Looked at when the list comes back from the server,
  // before the paint, and whenever a coin is hidden or shown again.
  useLayoutEffect(() => {
    const ol = ref.current
    if (!ol) return
    const rule = () => {
      const line = ol.querySelector<HTMLElement>('li[data-kept-line]')
      if (!line) return
      const cards = Array.from(ol.querySelectorAll<HTMLElement>('li[data-i]')).filter((li) => li.offsetParent)
      const both = cards.some((li) => li.hasAttribute('data-kept')) && cards.some((li) => !li.hasAttribute('data-kept'))
      line.style.display = both ? '' : 'none'
    }
    rule()
    window.addEventListener(HIDDEN_EVENT, rule)
    return () => window.removeEventListener(HIDDEN_EVENT, rule)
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
        (pts) => {
          if (!li.hasAttribute('data-open') || box.dataset.want !== file) return
          // (y is minus the price, so the ratio of the two is the ratio of the prices.)
          const change = pct ?? (pts[pts.length - 1][1] / pts[0][1] - 1) * 100
          if (pct === undefined) show(change)
          // What the chart's points are, for reading it (drawSpark). A year's are prices and
          // times as they stand; a file's are a shape, set against the span and its change.
          const xs = pts.map((p) => p[0])
          const [first, across] = [xs[0], xs[xs.length - 1] - xs[0] || 1]
          const today = Date.now()
          const read: Reading =
            file === '1y'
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

    // `landed`: the card came to rest where it was let go (and was not cut short on its way).
    const finish = (d: Drag, landed = false) => {
      drag = null
      d.li.style.transformOrigin = ''
      d.li.removeAttribute('data-flip-drag')
      if (d.priceEl) d.priceEl.innerHTML = d.priceHtml
      const all = rows()
      const to = all[d.target]
      if (landed && d.home && to) {
        // A kept card, dropped on another: the new order is stored and asked for. Until the
        // list comes back in it, the cards stay where they are, held by their offsets.
        sorted = true
        d.li.style.transform = `translate3d(0, ${d.home}px, 0)`
        for (const g of d.group) all[g]?.setAttribute('data-sorted', '')
        moveKept(Number(d.li.dataset.id), Number(to.dataset.id))
        router.refresh()
      } else {
        for (const g of d.group) if (all[g]) all[g].style.transition = all[g].style.transform = ''
        d.li.style.transform = d.li.style.transition = ''
      }
      retake()
    }

    // The kept cards between a held kept card's slot and the one it is over (`t`) move one
    // place toward its slot, to make room; the rest are where they belong.
    const makeRoom = (d: Drag, t: number) => {
      const all = rows()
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
        putAway(li)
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

    // By the x beside a card or the panel's Hide button (`[data-hide]`): the card fades where
    // it is, its panel shutting, and the list closes over it.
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
      if (self.pegged && d.capEl) d.capEl.textContent = own ? d.capText : cap(other.cap)
      if (!d.noteEl) return
      if (own) {
        readout(d.noteEl, null)
        d.noteEl.style.color = d.noteColor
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
        // screen), so the cards are held exactly where the new order will put them.
        pitch: p.li.getBoundingClientRect().height + (parseFloat(getComputedStyle(ol).rowGap) || 0),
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
        press.turn = { from: going.a, x: e.clientX, a: going.a, moves: [] }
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
      let dy = d.clientY - d.startY + (window.scrollY - d.startScroll)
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
        turn.moves.push({ t: e.timeStamp, x: e.clientX })
        if (turn.moves.length > 12) turn.moves.shift()
        turn.a = turn.from + (e.clientX - turn.x) * DEG_PER_PX
        return face(p.coin, turn.a)
      }
      // On the logo, a move that is more sideways than up or down turns the coin. One that
      // is more up or down is what it is anywhere on the card: a drag, or on touch a scroll.
      if (p?.coin && !drag) {
        const dx = Math.abs(e.clientX - p.x)
        if (dx > (p.touch ? SLOP : THRESHOLD) && dx >= Math.abs(e.clientY - p.y)) {
          clearTimeout(hold)
          // From where the pointer is now, so the coin does not jump the slop.
          p.turn = { from: 0, x: e.clientX, a: 0, moves: [{ t: e.timeStamp, x: e.clientX }] }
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
    // Another period in the header: charts open on it from here on, and one left open goes
    // over to it (just below).
    const period = coins[0]?.home[0] ?? ''
    if (period !== header) {
      header = period
      range = OPENS[period] ?? '1d'
    }
    const stillOpen = ol.querySelector<HTMLLIElement>('li[data-open]')
    if (stillOpen) spark(stillOpen)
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
