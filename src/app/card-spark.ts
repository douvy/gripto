import { fit, linePath, marks, nearest, smoothPath } from '@/lib/chart'
import { price, when } from '@/lib/format'

import { pageScale } from './scale'

// The chart in an open card: drawn into its slot from a coin's points (spark.ts), and read
// at a point by a mouse or a finger. flip-list.tsx decides when and with what.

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
// The least time between two ticks of the phone's vibration (ms), where it has one.
const TICK_EVERY = 30

// How many charts have been drawn: each one's ids are its own.
let drawn = 0
// What reads each slot's chart at a point: the latest drawing's (see `drawSpark`), called with
// where the pointer is across the window, or null when it has gone. The slot's listeners are
// put on once and outlive every drawing in it.
const scrubs = new WeakMap<HTMLElement, (clientX: number | null) => void>()
const wired = new WeakSet<HTMLElement>()
let ticked = 0

/** The points of a chart, as far as they can be read: see `drawSpark`. */
export type Reading = {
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
export function drawSpark(box: HTMLElement, pts: [number, number][], still: boolean, up: boolean, now: string, calm: boolean, read: Reading) {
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
      const i = nearest(xs, (clientX - box.getBoundingClientRect().left) / pageScale()) // the points are in the page's px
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
