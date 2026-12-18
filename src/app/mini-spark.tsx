'use client'

import { useEffect, useRef } from 'react'

import { agrees, fit, smoothPath, thin } from '@/lib/chart'
import { seamAt } from '@/lib/seen'

import { setChange } from './flip-list'
import { pageScale } from './scale'
import { landed, since } from './seen'
import { lineNow, priced, sparkPoints, yearChange } from './spark'

// Kept clear between the small chart and the name or the cap at its left: with less, the row
// goes without one.
const ROOM = 8
// The end's dot, and the room kept for it and for the line's own width inside the slot.
const DOT = 1.75
const EDGE = 2.5
// How long each chart covers (ms), to place the visitor's last look on it.
const SPAN = { '1d': 864e5, '7d': 7 * 864e5, '1y': 365 * 864e5 }
// The mark at that look: under this much line after it (px), it would sit on the end's dot.
const APART = 8
// A line with that mark is drawn in two parts, and its dot lands this much later (ms) than
// the dot of a line drawn in one (globals.css, `mini-two`).
const TWO = 240

/**
 * The small chart on a shut row: the shape of the coin's price over the header's period, as
 * one thin line with a dot on its end, the price now. It is the open card's chart, small:
 * the same points (`sparkPoints`, so a row that has shown this opens with its chart already
 * fetched), in the green or red of the change beside it, which it takes from that line
 * (`currentColor`).
 *
 * It is a shape only: the line fills the slot's height whatever the coin did, so how tall it
 * is says nothing of how far the price moved. Its points are real prices for a listed coin,
 * cut to the period and ended at the price the row shows (spark.ts, `lineNow`), and a chart
 * file's for a coin found by search.
 *
 * Only a slot in the markup; the line is drawn here, at the slot's own size in px (nothing
 * stretched), once the row is near the screen. On a phone the slot hangs off the left of the
 * change, on its line; from 640px it is larger, in a column of its own between the names and
 * the prices, both lines tall (coin-list.tsx places it). Where the name or the cap reaches
 * it, nothing is drawn: a row never loses a letter to it.
 * Narrower on a narrow phone (32px at 360, where 40 left ten rows in a hundred without
 * one), and left out under 340px, where half the rows had no room.
 *
 * `up`: whether the change beside it is a gain. A line of real prices is always drawn: it
 * ends at the price the change is counted to. A file's that ends the other way is not
 * (lib/chart.ts, `agrees`), unless that change is `slight`: under 1%, where the hourly file
 * and the live figure often part and neither says much (lib/chart.ts, `slight`).
 * For a year (`file` 1y, `up` null) there is no change beside it until this has the year's
 * prices: the row's change is worked out from them and written with the line, so the two
 * cannot disagree. A coin not yet a year old gets neither.
 * `ago`: the price the line's span began at (the row's price with its change undone), or
 * null where the list has no change for it (a year). Put on the slot (`data-ago`) and read
 * at each drawing, as the row's price is: both change with every fresh list, and neither
 * is a reason to draw the line again.
 * `calm`, a coin pegged to a currency: kept to the middle, as on the card. Its file is only
 * a shape, and at full height a move of 0.03% was a spike. Which way so flat a line ends
 * cannot be seen, so it is not held to `up`.
 * `delay`: ms before the line draws itself in, so the first rows' go one after another.
 *
 * On arriving again, for a coin whose price has changed since this visitor's last look
 * (seen.tsx): the stretch of the line since that look is drawn in white and cools to the
 * line's colour, as the price beside it is coloured and fades. The same line, drawn a
 * second time over the first and cut off at the look, so the two cannot part.
 * And it is drawn in two parts: up to the look, where a mark goes up and the line stops for
 * a moment, and then on to the end. What was there to see last time comes first and what
 * has happened since is added to it: drawn straight through, the white was only a change
 * of colour, and nothing said what it stood for.
 */
export function MiniSpark({ id, file, up, ago, slight, calm, delay }: { id: number; file: '1d' | '7d' | '1y'; up: boolean | null; ago: number | null; slight: boolean; calm: boolean; delay: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  // Only the first drawing waits: read once, so a later value does not run the effect again.
  const wait = useRef(delay)
  // What the slot last held, across this effect's runs: which chart (`key`), its points, and
  // whether a line of them was drawn.
  const last = useRef<{ key: string; pts: [number, number][]; shown: boolean } | null>(null)

  useEffect(() => {
    const el = ref.current
    const row = el?.closest<HTMLElement>('[data-row]')
    const li = row?.closest('li')
    if (!el || !row || !li) return
    let live = true
    // The same chart as the slot held: this ran again only because the change beside it did
    // (1H and 24H are read from one file, and fresh prices can turn a change round). The
    // line is put back as it was, in the same frame. A line draws itself in when it is new:
    // drawn in again here, a dozen rows in a hundred replayed theirs on a press of 1H, the
    // ones whose change had turned, and the rest stood still.
    const key = `${file}/${id}`
    const same = last.current?.key === key ? last.current : null
    let pts: [number, number][] | null = same?.pts ?? null
    let drawn = same?.shown ?? false
    let said = false

    const draw = () => {
      if (!pts) return
      const [w, h] = [el.clientWidth, el.clientHeight]
      // Not laid out: a hidden coin, or the change line showing a drag's reading.
      if (!w || !h) return
      // Is there room? Each line at the left that the slot is level with must end short of it.
      const box = el.getBoundingClientRect()
      const room = ROOM * pageScale() // set against boxes, which are in screen px (scale.ts)
      const fits = [...(row.querySelector('[data-lines]')?.children ?? [])].every((line) => {
        const at = line.getBoundingClientRect()
        if (at.bottom <= box.top || at.top >= box.bottom) return true
        return [...line.children].every((c) => c.getBoundingClientRect().right + room <= box.left)
      })
      // The first time there is something to draw, or to go without: the price beside it
      // is coloured in step with this (seen.tsx). `looked`: when, if it is due that.
      const looked = said ? null : since(li)
      const first = !said
      said = true
      const line = lineNow(file, pts, Number(li.dataset.price), el.dataset.ago ? Number(el.dataset.ago) : null)
      const told = up === null ? yearChange(li) !== null : calm || slight || priced(pts) || agrees(line.map((p) => p[1]), up)
      if (!fits || !told) {
        el.replaceChildren()
        if (last.current) last.current.shown = false
        if (first) landed(li, wait.current)
        return
      }
      const pad = calm ? h * 0.36 : EDGE
      const at = fit(thin(line, Math.round(w / 2)), 1, w - EDGE, pad, h - pad)
      const [ex, ey] = at[at.length - 1]
      const moving = !drawn && !matchMedia('(prefers-reduced-motion: reduce)').matches
      drawn = true
      const d = smoothPath(at)
      const along = moving && looked !== null ? seamAt(looked, Date.now(), SPAN[file]) : null
      // From the look to the end, with room for the line's round end and the dot. A look
      // from before the chart began: all of it.
      const from = along ? 1 + along * (w - EDGE - 1) : -4
      // Where the line is at the look: between the two points either side of it, which are
      // 2px apart, so a straight line between them is the curve to a fraction of a px.
      const k = at.findIndex((p) => p[0] >= from)
      const y = k > 0 ? at[k - 1][1] + ((from - at[k - 1][0]) / (at[k][0] - at[k - 1][0] || 1)) * (at[k][1] - at[k - 1][1]) : null
      // A short upright stroke through the line there: where the white begins.
      const tick = h > 20 ? 4 : 3
      const then = y === null || ex - from < APART ? '' : `<path class="mini-then" d="M${from.toFixed(2)} ${(y - tick).toFixed(2)}v${tick * 2}" stroke="#fff" stroke-width="1" stroke-linecap="round"/>`
      const fresh =
        along === null
          ? ''
          : `<clipPath id="mini-new-${id}"><rect x="${from.toFixed(2)}" y="-4" width="${(w + 4 - from).toFixed(2)}" height="${h + 8}"/></clipPath>` +
            `<g class="mini-new" clip-path="url(#mini-new-${id})">` +
            `<path pathLength="1" d="${d}" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
            `<circle cx="${ex.toFixed(2)}" cy="${ey.toFixed(2)}" r="${DOT}" fill="#fff"/>` +
            `</g>` +
            then
      // `pathLength="1"`: the line draws itself in by a dash of its whole length (globals.css).
      el.innerHTML =
        `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" class="block overflow-visible${moving ? ' mini-in' : ''}${then ? ' mini-two' : ''}" style="--mini-wait:${wait.current}ms">` +
        `<path pathLength="1" d="${d}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<circle cx="${ex.toFixed(2)}" cy="${ey.toFixed(2)}" r="${DOT}" fill="currentColor"/>` +
        fresh +
        `</svg>`
      if (then) {
        // How far along the line the look is, as a part of its length (not of its width:
        // the line is drawn in by its length): found by halving, x only ever rising along it.
        const line = el.querySelector('path')
        const all = line?.getTotalLength() ?? 0
        let [lo, hi] = [0, all]
        for (let i = 0; line && i < 12; i++) {
          const mid = (lo + hi) / 2
          if (line.getPointAtLength(mid).x < from) lo = mid
          else hi = mid
        }
        el.querySelector('svg')?.style.setProperty('--mini-at', (all ? lo / all : 0).toFixed(4))
      }
      if (last.current) last.current.shown = true
      if (first) landed(li, wait.current + (then ? TWO : 0))
    }
    const got = (points: [number, number][]) => {
      pts = points
      if (last.current?.key !== key) last.current = { key, pts: points, shown: false }
      // The year's change, beside the line it is read from. An open row's change is its
      // card's; flip-list.tsx puts this one back when it shuts.
      if (file === '1y' && !li.hasAttribute('data-open')) setChange(li, '1Y', yearChange(li))
      draw()
    }

    // Fetched when the row is within a screen or so of view, once.
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        near.disconnect()
        sparkPoints(file, String(id)).then(
          (points) => {
            if (live) got(points)
          },
          () => {}, // no chart for this coin: the row goes without
        )
      },
      { rootMargin: '600px 0px' },
    )
    if (pts) got(pts)
    else near.observe(row)
    // The slot's size and the room for it change with the row's width.
    const sized = new ResizeObserver(draw)
    sized.observe(row)
    return () => {
      live = false
      near.disconnect()
      sized.disconnect()
      el.replaceChildren()
    }
  }, [id, file, up, slight, calm])

  return <span ref={ref} data-mini data-ago={ago ?? undefined} aria-hidden className="mini pointer-events-none absolute top-1/2 right-2.5 h-[18px] w-8 -translate-y-1/2 max-[339px]:hidden min-[375px]:w-10 min-[390px]:w-12 sm:right-[168px] sm:h-7 sm:w-[88px]" />
}
