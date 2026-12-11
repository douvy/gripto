'use client'

import { useEffect, useRef, type ReactNode } from 'react'

import { flipPrice, multiple } from '@/lib/flip'
import { price } from '@/lib/format'

export type FlipCoin = { symbol: string; price: number; cap: number }

const THRESHOLD = 6 // px of vertical travel before a press becomes a drag (a click still opens the link)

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

type Drag = {
  li: HTMLLIElement
  i: number
  startY: number
  tops: number[] // each row's top, relative to the list
  height: number
  target: number
  priceEl: HTMLElement | null
  noteEl: HTMLElement | null
  priceHtml: string
  noteHtml: string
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
 * Let go and it springs back. Nothing is reordered.
 *
 * The rows are server-rendered children. This only adds listeners and writes to the dragged
 * row's DOM directly (transform, price text), so a drag never re-renders React and the glass.
 * Hooks in the markup: `li[data-i]`, `[data-flip-price]`, `[data-flip-note]`.
 * Mouse and pen only: on touch a vertical drag is the page scroll.
 */
export function FlipList({ coins, children }: { coins: FlipCoin[]; children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const ol = ref.current
    if (!ol) return

    let press: { li: HTMLLIElement; i: number; x: number; y: number } | null = null
    let drag: Drag | null = null
    let swallowClick = false
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches

    const rows = () => Array.from(ol.querySelectorAll<HTMLLIElement>('li[data-i]'))

    // Each card's glass draws a picture of the page behind it, and takes it again only when
    // told the glass moved. The kit listens (capture, on window) for a scroll of a box that
    // holds the glass: a scroll event on the list is that signal. Without it a row the held
    // card passed over keeps a ghost of it in its glass.
    const retake = () => ol.dispatchEvent(new Event('scroll'))

    const finish = (d: Drag) => {
      drag = null
      d.li.style.transform = ''
      d.li.style.transformOrigin = ''
      d.li.style.transition = ''
      d.li.removeAttribute('data-flip-drag')
      if (d.priceEl) d.priceEl.innerHTML = d.priceHtml
      retake()
    }

    const frame = (now: number) => {
      if (!drag) return
      const d = drag
      const dt = Math.min((now - d.last) / 1000, 1 / 30) // a dropped frame must not fling the card
      d.last = now
      const toY = d.released ? 0 : d.to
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
      const lean = still ? 0 : Math.max(-MAX_TILT, Math.min(MAX_TILT, d.vy * TILT))
      d.rot += (lean - d.rot) * Math.min(1, dt * 14)
      d.li.style.transform = `translate3d(0, ${d.y.toFixed(2)}px, 0) rotate(${d.rot.toFixed(3)}deg) scale(${d.s.toFixed(4)})`

      // The number eases toward its goal: it ticks, not jumps.
      d.shown += (d.goal - d.shown) * Math.min(1, dt * 14)
      if (Math.abs(d.goal - d.shown) < d.goal * 0.0005) d.shown = d.goal
      if (d.priceEl) d.priceEl.textContent = price(d.shown)

      const home = Math.abs(d.y) < 0.25 && Math.abs(d.vy) < 4 && Math.abs(d.s - 1) < 0.002 && d.shown === d.goal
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
        d.noteEl.innerHTML = d.noteHtml
        d.noteEl.style.color = d.noteColor
      } else {
        all[t]?.setAttribute('data-flip-target', '')
        d.noteEl.textContent = `${multiple(self.cap, other.cap)} · at ${other.symbol} cap`
        d.noteEl.style.color = other.cap >= self.cap ? '#62d67e' : '#f07b7a'
      }
    }

    const begin = (p: NonNullable<typeof press>) => {
      const all = rows()
      const priceEl = p.li.querySelector<HTMLElement>('[data-flip-price]')
      const noteEl = p.li.querySelector<HTMLElement>('[data-flip-note]')
      const own = coins[p.i]?.price ?? 0
      drag = {
        li: p.li,
        i: p.i,
        startY: p.y,
        tops: all.map((li) => li.offsetTop),
        height: p.li.offsetHeight,
        target: p.i,
        priceEl,
        noteEl,
        priceHtml: priceEl?.innerHTML ?? '',
        noteHtml: noteEl?.innerHTML ?? '',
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
      rows()[d.target]?.removeAttribute('data-flip-target')
      d.goal = coins[d.i]?.price ?? d.goal
      if (d.noteEl) {
        d.noteEl.innerHTML = d.noteHtml
        d.noteEl.style.color = d.noteColor
      }
      document.documentElement.removeAttribute('data-flipping')
      if (still) {
        d.y = d.vy = d.vs = 0
        d.s = 1
        d.shown = d.goal
      }
      // The release lands on the row's link: do not follow it.
      swallowClick = true
      setTimeout(() => (swallowClick = false), 0)
    }

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || e.pointerType === 'touch' || drag) return
      const li = (e.target as Element).closest<HTMLLIElement>('li[data-i]')
      if (!li) return
      press = { li, i: Number(li.dataset.i), x: e.clientX, y: e.clientY }
    }

    const onMove = (e: PointerEvent) => {
      if (press && !drag && Math.abs(e.clientY - press.y) > THRESHOLD) {
        begin(press)
        press = null
      }
      if (!drag || drag.released) return
      const d = drag
      let dy = e.clientY - d.startY
      // Rubber band past either end of the list.
      const min = d.tops[0] - d.tops[d.i]
      const max = d.tops[d.tops.length - 1] - d.tops[d.i]
      if (dy < min) dy = min + (dy - min) * RUBBER
      if (dy > max) dy = max + (dy - max) * RUBBER
      d.to = dy
      // The row under the dragged card's centre.
      const centre = d.tops[d.i] + dy + d.height / 2
      let t = d.tops.length - 1
      for (let i = 0; i < d.tops.length; i++) {
        const next = d.tops[i + 1]
        if (next === undefined || centre < (d.tops[i] + d.height + next) / 2) {
          t = i
          break
        }
      }
      setTarget(t)
    }

    const onUp = () => {
      press = null
      release()
    }

    const onClick = (e: MouseEvent) => {
      if (!swallowClick) return
      e.preventDefault()
      e.stopPropagation()
    }

    // A link or image starts a native drag of its URL on mouse move: not here.
    const onDragStart = (e: DragEvent) => e.preventDefault()

    ol.addEventListener('pointerdown', onDown)
    ol.addEventListener('click', onClick, true)
    ol.addEventListener('dragstart', onDragStart)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      if (drag) {
        cancelAnimationFrame(drag.raf)
        finish(drag)
      }
      ol.removeEventListener('pointerdown', onDown)
      ol.removeEventListener('click', onClick, true)
      ol.removeEventListener('dragstart', onDragStart)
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
