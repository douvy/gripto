'use client'

import { useEffect } from 'react'

import { best } from '@/lib/peek'

import { capyBrings, capyCatches, playCapy } from './capy-motion'
import { spin } from './flip-list'
import { yearChange } from './spark'

// Press the capy in the header (page.tsx, `[data-capy-peek]`) and it goes to find the best
// performer among the cards on screen: every card whose change can be seen. Nothing is written anywhere: the page shows the search.
//   1. It gathers itself and dives, nose first, behind the header's lower edge.
//   2. The search: the changes of those cards light one after another, down the
//      list, as if it were passing behind each (search(), below).
//   3. The find: the others are as they were. The winner's change stays lit, its card gets
//      a hairline in that figure's colour, and its logo turns over once (the flick's spin).
//   4. It comes up, nose first, from behind that card's top edge, with that coin on its head.
//      The best is up: it sees the figure. The heavy lid flies open, the ear comes forward,
//      the head pulls back (the take). It hops, eye shut in a smile, and the coin leaves its
//      head late, turns over and lands after it.
//      All are down: it comes up slowly, as far as the ear, and waits. Then the rest of the
//      way. It looks. The brow goes, then the ear, then a long blink, then the head. The coin
//      slides down its nose and falls behind the card. It does not look at it.
//   5. It goes back the way it came. Good news: it is wearing the winner's coin in the header,
//      and keeps it until the coin next changes (capyBrings in capy-motion.tsx). Bad news: it
//      has no coin, until one drops onto its head (the page-load drop).
//
// The capy behind the card is a copy of the header's drawing, in a box fixed over the page
// that ends at the card's top edge: the box cuts it off there, which is what puts it behind
// the card. Nothing is added to the list, so no card moves and none hears of it. The box
// follows the card each frame, and if the card goes (scrolled under the header, hidden,
// dragged, replaced) the copy is taken away and the header's capy comes straight back.
// Where the winner has no room above it for the copy (close under the header, or under a
// found coin's line of words), the winner is still the winner: the search and the find are
// the same, and the capy comes back up in the header with the coin, not behind the card.
//
// The copy has an eye the header's capy does not (rig(), below): the same eye wide open, and
// shut in a smile. The header's stays as it is drawn: half shut.

// The copy is bigger than the header's capy (38px): it is further forward, and its eye has to
// be read.
const SIZE = 52
// The box it comes up in: `LEFT` px of room behind the copy and the rest in front, for the
// dive. Its height is all that is ever seen of the copy.
const BOX_W = 124
const BOX_H = 48
const LEFT = 30
// Where the copy stands, until the coin on its head has been measured: its coin this far (px)
// from the copy's left edge. It stands so that its coin is over the gap between a card's logo
// and its name: the card above has the same gap, and the coin goes up into it, between that
// card's logo and its figures, and over neither.
const COIN_AT = 21
// How far it comes up past the card's edge (px): the whole eye, with room under it. The hop
// on top of that is kept clear of the logo of the card above (clearance(), below).
const UP = 31
// The copy comes up behind a card only if this much of the page is clear between the header
// and its top edge. Less than the copy needs: it may come up over the header's lower edge, where the
// header has nothing but the place the capy left.
const CLEAR = 18
// The hop as drawn: the head goes up HOP px from a crouch DIP px deep, stretched to STRETCH
// of its height as it leaves, and the coin FLIGHT px further. And the least clear space kept
// between the coin and the logo of the card above (SPARE), with a little more for the tilt
// of the head, which lifts the coin too (TILT).
const HOP = 4
const DIP = 3
const STRETCH = 1.06
const FLIGHT = 3.1
const SPARE = 2
// How far the head's tilt in the hop carries the coin back, toward the logo above (px).
const LEAN = 4
const TILT = 0.8
type Air = { hop: number; dip: number; stretch: number; flight: number }

/**
 * How high the hop may go: `room` is the px above the resting coin to the logo above it, and
 * `tall` how far the coin is above the copy's foot, which the stretch is measured from. With
 * room for all of it, the hop is as drawn. With less, the coin's flight is given up first,
 * then the stretch, then the top of the hop; and what the hop loses at the top it gets back
 * in the crouch, so the head travels as far as it did.
 */
function clearance(room: number, tall: number): Air {
  let free = room - SPARE - TILT
  const flight = Math.max(0.6, Math.min(FLIGHT, free - HOP - (STRETCH - 1) * tall))
  free -= flight
  const stretch = Math.max(1.015, Math.min(STRETCH, 1 + (free - HOP) / tall))
  free -= (stretch - 1) * tall
  const hop = Math.max(1.5, Math.min(HOP, free))
  return { hop, dip: DIP + (HOP - hop), stretch, flight }
}

// A card that slides this close to the header while it is being looked at ends the look.
const NEAR = 8

// The two reactions as written below, with no search in them: how long each takes, when the
// copy starts up (`rise`) and down again (`away`), and when the header's capy starts back.
// The search goes in after the dive: every later time is moved on by `lead`.
const TIMES = { up: { total: 4700, rise: 950, away: 4000, back: 4250 }, down: { total: 5800, rise: 1000, away: 4850, back: 5350 } }
// The dive is over by now (ms): times up to this are not moved.
const DIVED = 660
let lead = 0
// The search: the first change lights at SWEEP and the next a step later, and so on. The
// whole of it takes about SWEPT however many cards are on screen: a step is that shared out
// among them, no longer than SLOW (a few cards, looked at one by one) and no shorter than
// FAST (a tall window of them, a ripple). FOUND after the last, the winner's lights again and
// stays: after the last one's own light is out (360ms, in search()). The copy starts up
// REVEAL after that. With no copy, the header's capy starts back HOME after the find.
const SWEEP = 720
const SWEPT = 800
const SLOW = 130
const FAST = 60
const FOUND = 320
const pace = (cards: number) => Math.max(FAST, Math.min(SLOW, SWEPT / Math.max(1, cards)))
const REVEAL = 550
const HOME = 1100

const INK = '#1a0906'
const OUT = 'cubic-bezier(0.2, 0.8, 0.3, 1)' // arrives and settles
const IN = 'cubic-bezier(0.5, 0, 0.9, 0.4)' // falls: slow, then fast
const SOFT = 'ease-in-out'
const DIVE = 'cubic-bezier(0.45, 0, 0.75, 0.3)' // over the edge: gathers, then goes
const LEAVE = 'cubic-bezier(0.45, 0, 0.6, 1)' // behind the card again: no hurry at either end

// One value of one property at a time (ms). The easing is for the way from it to the next.
type Key = [ms: number, value: string, easing?: string]

/**
 * Animates one property of one element over `total` ms. It holds the first value until its
 * time comes and the last one to the end.
 */
function run(el: Element | null | undefined, prop: string, total: number, keys: Key[]): Animation | undefined {
  if (!el) return
  const list = [...keys]
  if (list[0][0] > 0) list.unshift([0, list[0][1]])
  if (list[list.length - 1][0] < total) list.push([total, list[list.length - 1][1]])
  const frames = list.map(([ms, value, easing]) => ({ offset: ms / total, [prop]: value, easing: easing ?? 'linear' }))
  return el.animate(frames, { duration: total, fill: 'both' })
}

/** The same, for a reaction's own times: all that follows the dive is `lead` later. */
function track(el: Element | null | undefined, prop: string, total: number, keys: Key[]): Animation | undefined {
  return run(el, prop, total + lead, keys.map(([ms, value, easing]): Key => [ms > DIVED ? ms + lead : ms, value, easing]))
}

/** A value that changes at once at `ms`: from `a` to `b`. */
const cut = (ms: number, a: string, b: string): Key[] => [
  [ms - 1, a],
  [ms, b],
]

const xy = (x: number, y: number) => `${x}px ${y}px`
const deg = (r: number) => `${r}deg`
const to = (x: number, y: number, r = 0, sx = 1) => `translate(${x}px, ${y}px) rotate(${r}deg) scaleX(${sx})`

const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  return el
}

/**
 * Gives the copy the eyes it acts with. The drawing's eye (the lower part of an oval under a
 * flat lid) becomes `half`; over it, unseen until they are wanted, the oval whole with a
 * light in it (`wide`) and an arch (`glad`: shut, smiling). In the eye's own coordinates.
 */
function rig(twin: SVGSVGElement) {
  const eye = twin.querySelector<SVGGElement>('.capy-eye')
  const inner = eye?.firstElementChild
  if (!eye || !inner) return null
  const half = svg('g', {})
  half.append(...inner.children)
  const wide = svg('g', {})
  wide.append(
    svg('ellipse', { cx: 104, cy: 85, rx: 7.6, ry: 8.8, transform: 'rotate(7 104 85)', fill: INK }),
    svg('circle', { cx: 107, cy: 81.2, r: 2.4, fill: '#fff7ea' }),
  )
  const glad = svg('path', { d: 'M95.5 89C98.5 79.5 109.5 79 113 90', fill: 'none', stroke: INK, 'stroke-width': 3.8, 'stroke-linecap': 'round' })
  // The lid's bar, which tilts into a worried brow.
  const brow = half.querySelector<SVGPathElement>('path')
  for (const el of [wide, glad, brow]) {
    if (!el) continue
    el.style.transformBox = 'fill-box'
    // The eye opens upward from its lower edge. The brow turns about its middle.
    el.style.transformOrigin = el === wide ? '50% 100%' : 'center'
  }
  wide.style.opacity = glad.style.opacity = '0'
  inner.append(half, wide, glad)
  return { eye, half, wide, glad, brow }
}

type Parts = {
  head: SVGSVGElement // the header's capy
  twin: SVGSVGElement | null // the copy behind the card, where there is room for one
  sink: number // how far down the header's capy goes to be out of sight (px)
  note: HTMLElement | null // the winner's change, the figure it has come to look at
  air: Air // how high the hop and the coin may go
}

/** Good news. Every track of it, in the order things happen. */
function glad({ head, twin, sink, note, air }: Parts): (Animation | undefined)[] {
  const { total: T, back } = TIMES.up
  const r = twin && rig(twin)
  const ear = twin?.querySelector('.capy-ear-b')
  const { hop, dip, stretch, flight } = air
  const u = 200 / SIZE // the coin moves in the drawing's units: this many to a px
  return [
    // The header's capy. Down into itself with a look down at the list, up on its toes
    // leaning back, and over: a dive, nose first. Back the same way up, with the weight arriving after the head.
    track(head, 'translate', T, [[160, xy(0, 0), SOFT], [330, xy(0, -4), DIVE], [640, xy(8, sink)], [back, xy(-3, sink), OUT], [back + 280, xy(0, -3), SOFT], [back + 370, xy(0, 1), SOFT], [T, xy(0, 0)]]),
    track(head, 'rotate', T, [[0, deg(0), SOFT], [160, deg(6), SOFT], [330, deg(-8), DIVE], [640, deg(40)], [back - 1, deg(40)], [back, deg(-22), OUT], [back + 300, deg(4), SOFT], [back + 400, deg(0)]]),
    track(head, 'scale', T, [[0, '1 1', SOFT], [160, '1.06 0.9', SOFT], [330, '0.96 1.06', DIVE], [640, '1 1'], [back, '0.97 1.05', OUT], [back + 280, '0.98 1.03', SOFT], [back + 370, '1.04 0.95', SOFT], [T, '1 1']]),
    // Its coin is left in the air for a moment when it goes, and comes down on it when it is back.
    track(head.querySelector('.capy-coin'), 'transform', T, [[330, to(0, 0), 'ease-out'], [480, to(0, -16), IN], [640, to(0, 0)], [back + 240, to(0, 0), 'ease-out'], [back + 330, to(0, -12), IN], [back + 410, to(0, 0)]]),

    // The copy. It steals up: as far as the ear, nose in the air, and stops. Then the rest of
    // the way, levelling as it comes, with nothing sudden in it.
    track(twin, 'translate', T, [[950, xy(8, 16), SOFT], [1600, xy(3, -12)], [1850, xy(3, -12), SOFT], [2400, xy(0, -UP - 1), SOFT], [2520, xy(0, -UP)],
      // The take: back a touch.
      [2750, xy(0, -UP), OUT], [2880, xy(-1.5, -UP - 1.5)], [3080, xy(-1.5, -UP - 1.5), SOFT],
      // The hop: into the legs, up long, down on its weight, a small rebound.
      [3210, xy(0, -UP + dip), OUT], [3390, xy(0, -UP - hop), IN], [3550, xy(0, -UP), 'ease-out'], [3640, xy(0, -UP + 2), SOFT], [3800, xy(0, -UP - 1), SOFT], [3900, xy(0, -UP)],
      // Up a touch, and down behind the card again the way it came, nose first.
      [4000, xy(0, -UP), SOFT], [4100, xy(-1, -UP - 1.5), LEAVE], [4520, xy(12, 18)]]),
    track(twin, 'rotate', T, [[950, deg(-22), SOFT], [1600, deg(-14)], [1850, deg(-14), SOFT], [2400, deg(2), SOFT], [2520, deg(0)], [2750, deg(0), OUT], [2880, deg(-7)], [3080, deg(-7), SOFT], [3210, deg(3), OUT], [3390, deg(-4), IN], [3550, deg(0), 'ease-out'], [3640, deg(2), SOFT], [3800, deg(0)], [4000, deg(0), SOFT], [4100, deg(-5), LEAVE], [4520, deg(30)]]),
    track(twin, 'scale', T, [[3080, '1 1', SOFT], [3210, '1.06 0.91', OUT], [3390, `${(1 - (stretch - 1) / 2).toFixed(3)} ${stretch.toFixed(3)}`, IN], [3550, '1 1', 'ease-out'], [3640, '1.07 0.91', SOFT], [3800, '0.99 1.02', SOFT], [3900, '1 1']]),

    // The eye. Half shut, as ever. Then it sees: open, a little too far, and back. Shut in a
    // smile for the hop. Half shut again when it is over.
    track(r?.half, 'opacity', T, [...cut(2750, '1', '0'), ...cut(3980, '0', '1')]),
    track(r?.wide, 'opacity', T, [...cut(2750, '0', '1'), ...cut(3210, '1', '0')]),
    track(r?.wide, 'transform', T, [[2750, 'scale(1, 0.5)', OUT], [2850, 'scale(1.12, 1.22)', SOFT], [2970, 'scale(1, 1)']]),
    track(r?.glad, 'opacity', T, [...cut(3210, '0', '1'), ...cut(3980, '1', '0')]),
    track(r?.glad, 'transform', T, [[3210, 'scale(1.25)', OUT], [3320, 'scale(1)']]),
    // The figure it found, lit since the find (search()), swells once more as the eye opens.
    track(twin && note, 'transform', T, [[2750, 'scale(1)', OUT], [2900, 'scale(1.1)', SOFT], [3300, 'scale(1)']]),
    // The ear: back a little when the head arrives, forward at what it sees, back on the
    // landing, and trailing as it goes.
    track(ear, 'transform', T, [[2380, 'rotate(0deg)', 'ease-out'], [2480, 'rotate(-14deg)', SOFT], [2610, 'rotate(3deg)', SOFT], [2690, 'rotate(0deg)'], [2750, 'rotate(0deg)', OUT], [2850, 'rotate(13deg)'], [3540, 'rotate(13deg)', 'ease-out'], [3620, 'rotate(-18deg)', SOFT], [3740, 'rotate(4deg)', SOFT], [3820, 'rotate(0deg)'], [4100, 'rotate(0deg)', SOFT], [4320, 'rotate(-22deg)']]),
    // The coin. It rides up a little when the head stops under it. In the hop it leaves late
    // and turns over once. At the top it hangs where it is while the head falls away under
    // it, then drops onto it: its time in the air is in the hang, not in the height.
    track(twin?.querySelector('.capy-coin'), 'transform', T, [[2400, to(0, 0), 'ease-out'], [2500, to(0, -6), SOFT], [2610, to(0, 0)],
      [3240, to(0, 0), OUT], [3350, to(0, -0.65 * flight * u, 0, 0), 'linear'], [3440, to(0, -flight * u, 0, -1), 'linear'], [3550, to(0, -(flight + 0.85 * hop) * u, 0, 0), IN], [3665, to(0, 0, 0, 1), 'ease-out'], [3725, to(0, -4), 'ease-in'], [3790, to(0, 0)],
      [4110, to(0, 0), SOFT], [4320, to(-3, -8)]]),
  ]
}

/** Bad news. */
function sorry({ head, twin, sink }: Parts): (Animation | undefined)[] {
  const { total: T, back } = TIMES.down
  const r = twin && rig(twin)
  const droop = 3500 // the head goes
  const slide = droop + 420 // the coin starts down its nose
  const gone = 4850 // the copy starts down
  return [
    // The header's capy leaves as it always does. It comes back slowly and sits a little low.
    track(head, 'translate', T, [[160, xy(0, 0), SOFT], [330, xy(0, -4), DIVE], [640, xy(8, sink)], [back, xy(0, sink), 'cubic-bezier(0.3, 0.6, 0.4, 1)'], [T - 120, xy(0, 2), SOFT], [T, xy(0, 0)]]),
    track(head, 'rotate', T, [[0, deg(0), SOFT], [160, deg(6), SOFT], [330, deg(-8), DIVE], [640, deg(40)], [back - 1, deg(40)], [back, deg(5), 'ease-out'], [T, deg(0)]]),
    track(head, 'scale', T, [[0, '1 1', SOFT], [160, '1.06 0.9', SOFT], [330, '0.96 1.06', DIVE], [640, '1 1'], [T - 120, '1.03 0.95', SOFT], [T, '1 1']]),
    track(head.querySelector('.capy-coin'), 'transform', T, [[330, to(0, 0), 'ease-out'], [480, to(0, -16), IN], [640, to(0, 0)]]),
    // It lost its coin behind the card. It comes back without one.
    track(head.querySelector('.capy-coin'), 'opacity', T, cut(650, '1', '0')),
    track(head.querySelector('.capy-shadow'), 'opacity', T, cut(650, '0.3', '0')),

    // The copy. As far as the ear, and no further for a while. Then the rest.
    track(twin, 'translate', T, [[1000, xy(3, 16), SOFT], [1900, xy(1, -12)], [2300, xy(1, -12), SOFT], [2900, xy(0, -UP)],
      // It looks. Then the head goes down at the nose, and stays.
      [droop, xy(0, -UP), SOFT], [droop + 600, xy(1, -UP + 1)],
      [gone, xy(1, -UP + 1), 'cubic-bezier(0.45, 0, 0.7, 0.6)'], [gone + 500, xy(4, 18)]]),
    track(twin, 'rotate', T, [[1000, deg(-5), SOFT], [2300, deg(-5), SOFT], [2900, deg(0)], [droop, deg(0), SOFT], [droop + 600, deg(8)], [gone, deg(8), 'ease-in'], [gone + 500, deg(15)]]),
    track(twin, 'scale', T, [[droop, '1 1', SOFT], [droop + 600, '1.02 0.97']]),

    // The eye goes to the figure. The brow goes up at the nose. A long blink, and it does not
    // open all the way again.
    track(r?.half, 'transform', T, [[3000, 'translate(0px, 0px)', SOFT], [3160, 'translate(1.6px, 1.2px)']]),
    track(r?.brow, 'transform', T, [[3200, 'rotate(0deg)', SOFT], [3480, 'rotate(-13deg) translateY(-1px)']]),
    // The ear goes back, slowly.
    track(twin?.querySelector('.capy-ear-b'), 'transform', T, [[3350, 'rotate(0deg)', SOFT], [droop + 560, 'rotate(-30deg)']]),
    // The coin: down the nose, slowly, to the end of it, and off.
    track(twin?.querySelector('.capy-coin'), 'transform', T, [[slide, to(0, 0), 'cubic-bezier(0.5, 0, 0.8, 0.5)'], [slide + 480, to(34, 12, 24), 'cubic-bezier(0.5, 0, 0.9, 0.5)'], [slide + 720, to(62, 170, 110)]]),
  ]
}

// `roomy`: there is room above it for the copy to come up.
type Card = { li: HTMLLIElement; row: HTMLElement; id: number; change: number | null; roomy: boolean }

/**
 * The cards whose change is on screen, in the order shown: `floor` is the header's foot. A
 * card half under the header or half off the bottom counts if its figure can be seen. Each is
 * in the running, whether or not the capy could come up behind it.
 */
function cards(floor: number): Card[] {
  const out: Card[] = []
  const year = new URLSearchParams(window.location.search).get('change') === '1y'
  for (const li of document.querySelectorAll<HTMLLIElement>('li[data-i]')) {
    const row = li.querySelector<HTMLElement>('[data-row]')
    if (!row || !li.offsetParent) continue // hidden (hidden.tsx)
    const r = row.getBoundingClientRect()
    const figure = (li.querySelector('[data-flip-note]') ?? row).getBoundingClientRect()
    if (figure.top < floor) continue
    if (figure.bottom > window.innerHeight) break
    // Under a coin found by search there is a line of words, where the copy would come up.
    const roomy = r.top >= floor + CLEAR && !li.previousElementSibling?.querySelector(':scope > p')
    // The list has no figure for a year (`data-pct` is then missing): with the header on 1Y
    // the row's change is the one worked out in the browser, as it shows (spark.ts).
    const pct = li.dataset.pct
    out.push({ li, row, id: Number(li.dataset.id), change: pct !== undefined ? Number(pct) : year ? yearChange(li) : null, roomy })
  }
  return out
}

/**
 * The search and the find, in real ms, over `total`. The change of each card lights for a
 * moment, one after another down the list. At `found` the winner's lights again and stays
 * lit until `away`, its card gets a hairline in the figure's colour, and (look(), below) its logo
 * turns over. Only what the cards already have: their figures get brighter and a little
 * bigger from the right edge, where they are set.
 */
function search(seen: Card[], win: Card, sad: boolean, total: number, step: number, found: number, away: number): (Animation | undefined)[] {
  const all: (Animation | undefined)[] = []
  let n = 0
  for (const card of seen) {
    if (card.change === null) continue
    const note = card.li.querySelector('[data-flip-note]')
    const t = SWEEP + n++ * step
    const lit: Key[] = [[t, 'brightness(1)', SOFT], [t + 120, 'brightness(2.1)', SOFT], [t + 360, 'brightness(1)']]
    const big: Key[] = [[t, '1', SOFT], [t + 120, '1.12', SOFT], [t + 360, '1']]
    if (card === win) {
      lit.push([found, 'brightness(1)', OUT], [found + 160, 'brightness(1.6)'], [away, 'brightness(1.6)', SOFT], [away + 400, 'brightness(1)'])
      big.push([found, '1', OUT], [found + 160, '1.16', SOFT], [found + 520, '1'])
    }
    all.push(run(note, 'transformOrigin', total, [[0, '100% 50%']]), run(note, 'filter', total, lit), run(note, 'scale', total, big))
  }
  // The winner's card is marked the way a chosen thing is marked anywhere on a quiet page: a
  // hairline round it in the figure's green or red, and the faintest wash of that over its
  // fill. No light: it was a green glow from the card's foot, and that was a prize, not a
  // mark. Drawn on the card's own fill layer (.glow in globals.css), whose blue haze stays
  // as it is: its shadow is first in both lists, so only the line and the wash come and go.
  const c = sad ? '240 123 122' : '98 214 126'
  const mark = (line: number, wash: number) => `0 0 36px rgb(26 44 160 / 0.063), inset 0 0 0 1px rgb(${c} / ${line}), inset 0 0 0 200px rgb(${c} / ${wash})`
  const on = sad ? mark(0.4, 0.025) : mark(0.5, 0.035)
  all.push(run(win.li.querySelector('.glow'), 'boxShadow', total, [[found, mark(0, 0), SOFT], [found + 400, on], [away, on, SOFT], [away + 400, mark(0, 0)]]))
  return all
}

// The look that is under way: ends it, tidily, wherever it has got to.
let end: (() => void) | null = null

function look() {
  if (end || document.documentElement.hasAttribute('data-flipping')) return
  const button = document.querySelector<HTMLElement>('[data-capy-peek]')
  const capy = button?.querySelector<SVGSVGElement>('[data-capy-root]')
  const bar = document.querySelector('.topbar')
  if (!button || !capy || !bar) return
  const floor = bar.getBoundingClientRect().bottom
  const seen = cards(floor)
  const pick = best(seen.map((c) => c.change))
  if (!pick) return
  const win = seen[pick.at]
  const { li, row, id } = win
  // Reduced motion: it goes nowhere. The coin on its head is the winner's for a moment.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return capyCatches(id)

  const sad = pick.mood === 'down'
  const times = TIMES[pick.mood]
  // When the search is over, and so how much later all of the reaction is.
  const lit = seen.filter((c) => c.change !== null).length
  const step = pace(lit)
  const found = SWEEP + lit * step + FOUND
  lead = win.roomy ? found + REVEAL - times.rise : found + HOME - times.back
  const back = times.back + lead
  const total = times.total + lead
  const away = win.roomy ? times.away + lead : found + HOME - 200

  // The copy: the same drawing, without its definitions (the header's are the page's) and
  // without the marks the header's capy is found by.
  let box: HTMLElement | null = null
  let twin: SVGSVGElement | null = null
  if (win.roomy) {
    box = document.createElement('div')
    box.setAttribute('data-glass-skip', '') // not part of the page the cards' glass pictures
    box.setAttribute('aria-hidden', 'true')
    box.style.cssText = `position:fixed;left:0;top:0;z-index:40;width:${BOX_W}px;height:${BOX_H}px;overflow:hidden;pointer-events:none`
    twin = capy.cloneNode(true) as SVGSVGElement
    twin.querySelector('defs')?.remove()
    twin.removeAttribute('data-capy-root')
    twin.removeAttribute('data-capy')
    twin.removeAttribute('class')
    // It turns about the back of its neck, so the nose leads.
    twin.style.cssText = `position:absolute;left:${LEFT}px;top:${BOX_H}px;width:${SIZE}px;height:${SIZE}px;overflow:visible;transform-origin:30% 100%`
    // The coin on its head is the winner's: the picture the card already has, so nothing is fetched.
    const logo = twin.querySelector<SVGImageElement>('[data-capy-logo]')
    const src = li.querySelector<HTMLImageElement>('[data-coin] img')?.currentSrc
    if (logo && src) {
      logo.removeAttribute('data-capy-logo')
      logo.setAttribute('href', src)
      logo.style.display = ''
    }
    box.append(twin)
  }

  // Its coin over the middle of the gap between the card's logo and its name, the box's foot
  // one px under the card's top edge.
  let coinAt = COIN_AT
  const place = () => {
    const r = row.getBoundingClientRect()
    const c = (li.querySelector('[data-coin]') ?? row).getBoundingClientRect()
    const name = (row.children[1] ?? row).getBoundingClientRect()
    if (box) box.style.transform = `translate(${Math.round((c.right + name.left) / 2 - coinAt - LEFT)}px, ${r.top - BOX_H + 1}px)`
    return r.top
  }
  place()
  if (box) document.body.append(box)

  // The coin as it stands on the copy, before anything moves it: where it is across the copy
  // (and the copy is set again by that), and how far it is above the copy's foot.
  let room = Infinity
  let tall = SIZE
  let coin = twin?.querySelector('.capy-coin')?.getBoundingClientRect()
  if (coin && twin) {
    const t = twin.getBoundingClientRect()
    coinAt = coin.left + coin.width / 2 - t.left
    tall = t.bottom - coin.top
    place()
    coin = twin.querySelector('.capy-coin')?.getBoundingClientRect()
  }
  // The room over it: up to the logo of the card above, a circle, where the coin is under
  // any of it. The head's tilt carries the coin a few px back toward that logo, so the coin
  // is taken as that much wider on that side. The coin will be UP px higher than it is now.
  let above = li.previousElementSibling
  while (above && !(above instanceof HTMLLIElement && above.hasAttribute('data-i') && above.offsetParent)) above = above.previousElementSibling
  const over = above?.querySelector('[data-coin]')?.getBoundingClientRect()
  if (coin && over) {
    const radius = over.width / 2
    const centre = over.left + radius
    const off = Math.max(0, coin.left - LEAN - centre, centre - coin.right)
    if (off < radius) room = coin.top - UP - (over.top + radius + Math.sqrt(radius * radius - off * off))
  }

  // The header's capy is cut off at the header's lower edge, and dives past it.
  const under = floor - 1 - button.getBoundingClientRect().bottom
  const sink = capy.getBoundingClientRect().height + under + 18
  button.style.clipPath = `inset(-80px -60px ${-under}px -60px)`
  button.setAttribute('data-busy', '')
  capy.style.transformOrigin = '50% 100%'

  const all = [...(sad ? sorry : glad)({ head: capy, twin, sink, note: li.querySelector<HTMLElement>('[data-flip-note]'), air: clearance(room, tall) }), ...search(seen, win, sad, total, step, found, away)]
  const head = all[0]
  if (!head) return

  const timers = [
    // The find: the winner's logo turns over once, the way a flick turns it (lib/spin.ts:
    // 0.6 deg/ms carries it one whole turn).
    window.setTimeout(() => {
      const coin = li.querySelector<HTMLElement>('[data-coin]')
      if (coin && li.isConnected) spin(coin, 0, 0.6)
    }, found),
    // Good news: out of sight, it takes the winner's coin for its own, to come home with.
    sad ? 0 : window.setTimeout(() => capyBrings(id), found),
  ]

  let raf = 0
  const stop = (cut: boolean) => {
    if (!end) return
    end = null
    cancelAnimationFrame(raf)
    for (const t of timers) clearTimeout(t)
    const t = Number(head.currentTime ?? 0)
    for (const a of all) a?.cancel()
    box?.remove()
    button.removeAttribute('data-busy')
    // Cut short while it was away: it comes straight up again. The edge that cuts it off
    // stays until it is up.
    if (cut && t > 500 && t < back) {
      capy.animate([{ translate: xy(0, sink) }, { translate: xy(0, 0) }], { duration: 260, easing: OUT }).finished.then(tidy, tidy)
    } else tidy()
    // It lost its coin: here it comes, onto its head, the way it does when the page loads.
    if (sad && (!cut || t >= back)) playCapy('drop')
  }
  const tidy = () => {
    if (end) return // pressed again already
    button.style.clipPath = ''
    capy.style.transformOrigin = ''
  }
  end = () => stop(true)

  const follow = () => {
    const gone = !li.isConnected || !li.offsetParent || document.documentElement.hasAttribute('data-flipping')
    if (gone) return stop(true)
    const top = place()
    if (box && (top < bar.getBoundingClientRect().bottom + NEAR || top > window.innerHeight)) return stop(true)
    raf = requestAnimationFrame(follow)
  }
  raf = requestAnimationFrame(follow)
  head.finished.then(
    () => stop(false),
    () => {},
  )
}

/** Listens for a press on the capy. The button is server-rendered (page.tsx). */
export function CapyPeek() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest?.('[data-capy-peek]')) look()
    }
    document.addEventListener('click', onClick)
    return () => {
      document.removeEventListener('click', onClick)
      end?.()
    }
  }, [])
  return null
}
