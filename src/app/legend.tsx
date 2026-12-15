'use client'

import { useEffect } from 'react'

import type { Cap } from '@/lib/keys'
import { DOWN, tell, type Told } from '@/lib/legend'

import { Glyph, Key } from './search'

// The keys that work the list (keys.tsx), in the bottom left corner of the window. Each row
// is a key and what it does: the search box's flat tag, then one word or two. No "to"
// before them: six rows each starting with it was a column of the same word. At rest there
// is one tag, `?`, and nothing else.
//
// Two rows say what their key would do now, to the coin it would do it to (keys.tsx):
// Enter is "close" on a row that is open, P is "unpin" on a coin that is pinned. Both
// words are in the page and the styles show one (globals.css, "The legend"), from what the
// list itself says (`data-open`, `data-kept`, where the focus is), so there is nothing here
// to keep in step with it.
//
// When it is up, and for how long, is lib/legend.ts (a look under the pointer, kept by a
// press on the `?`, in passing while the keyboard is used). This file tells that of what
// happens, keeps its clock, and shows what it says:
//
//   `data-open`   on the legend: it is up. The styles read it (globals.css, "The legend"),
//                 and `aria-expanded` on the `?` is kept the same.
//   `data-kept`   it was asked to stay: the `?` is drawn held down, which is how to tell a
//                 legend that will stay from one that is only being looked at.
//   `data-lit`    on a key's tag: that key is down (keys.tsx says which).
//
// Only where there is a pointer to hover with and the window is wide enough that the corner
// is empty (1024px: the list is 576px wide, in the middle). On a phone it is not in the
// page: there is no keyboard to say anything about.

// A tap is over in less than a frame or two of this: the tag stays lit this long after the
// last press of it, so a tap is seen, and a held key (which repeats) stays lit throughout.
const LIT = 160

let state = DOWN
let timer: ReturnType<typeof setTimeout> | undefined
const lights: Partial<Record<Cap, ReturnType<typeof setTimeout>>> = {}

const legend = () => document.querySelector<HTMLElement>('[data-legend]')

/** Tells the legend of something (lib/legend.ts), and shows what it then is. */
function told(what: Told) {
  const [next, wait] = tell(state, what)
  state = next
  clearTimeout(timer)
  if (wait !== null) timer = setTimeout(() => told('time'), wait)
  const el = legend()
  if (!el) return
  el.toggleAttribute('data-open', state.up)
  el.toggleAttribute('data-kept', state.kept)
  el.querySelector('button')?.setAttribute('aria-expanded', String(state.up))
}

function light(cap: Cap) {
  for (const el of legend()?.querySelectorAll(`[data-cap="${cap}"]`) ?? []) el.setAttribute('data-lit', '')
  clearTimeout(lights[cap])
  lights[cap] = setTimeout(() => {
    for (const el of legend()?.querySelectorAll(`[data-cap="${cap}"]`) ?? []) el.removeAttribute('data-lit')
  }, LIT)
}

/** The keyboard is in use on the page. */
export function legendShow() {
  told('key')
}

/** One of its keys was pressed: that key's tag lights. */
export function legendPress(cap: Cap) {
  told('key')
  light(cap)
}

/** The `?` key. */
export function legendToggle() {
  light('help')
  told('help')
}

/** Esc, with no card open to take it. */
export function legendDismiss() {
  told('esc')
}

/**
 * A row of it: the keys, in a column as wide as the widest pair, then what they do. `or`:
 * what they do instead, to a coin that is already so (globals.css shows one of the two).
 */
function Row({ i, children, does, or }: { i: number; children: React.ReactNode; does: string; or?: string }) {
  return (
    // `--i`: how many rows up from the `?` it is. The rows come up one after another from
    // there (globals.css).
    <li style={{ '--i': i } as React.CSSProperties} data-turn={or} className="flex items-center gap-2">
      <span className="flex w-14 items-center gap-1">{children}</span>
      <span data-does="">{does}</span>
      {or && <span data-or="">{or}</span>}
    </li>
  )
}

export function Legend() {
  useEffect(() => {
    const el = legend()
    const button = el?.querySelector('button')
    if (!el || !button) return
    // On the legend, not the `?` alone: the rows are part of it once they are up, so the
    // pointer can go from the `?` onto them and it is still being looked at.
    const enter = () => told('enter')
    const leave = () => told('leave')
    // A pointer's press leaves the focus on the `?`, and the next key pressed anywhere
    // (J, say) then draws the keyboard's ring round it, as if the keyboard were there. The
    // pointer takes the focus off again, as it does on a row (flip-list.tsx). A press from
    // the keyboard (`detail` 0: Enter, with the focus on the `?`) keeps it, and its ring.
    const press = (e: MouseEvent) => {
      if (e.detail) button.blur()
      told('press')
    }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leave)
    button.addEventListener('click', press)
    return () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', leave)
      button.removeEventListener('click', press)
      clearTimeout(timer)
      state = DOWN
    }
  }, [])
  return (
    // `data-glass-skip`: the cards' glass draws a picture of the page, and this is not part
    // of it. No pointer events of its own: its box covers the corner whether or not the
    // rows are showing. The `?` takes them always, and the rows while they are up
    // (globals.css).
    <aside
      data-legend=""
      data-glass-skip=""
      aria-label="Keyboard shortcuts"
      className="pointer-events-none fixed bottom-[22px] left-6 z-20 hidden flex-col font-mono text-[11px] leading-none text-white/45 select-none lg:[@media(pointer:fine)]:flex"
    >
      {/* The space under each row is the row's own (padding, not a gap between them), so
          the pointer goes from the `?` up the rows without ever being off the legend. */}
      <ul id="legend-keys" className="legend-rows flex flex-col *:pb-[7px]">
        <Row i={5} does="move">
          <Key cap="j">J</Key>
          <Key cap="k">K</Key>
        </Row>
        <Row i={4} does="open" or="close">
          <Key cap="enter">
            <Glyph d="M10 2.5v3a2 2 0 0 1-2 2H2.5M5 5 2.5 7.5 5 10" />
          </Key>
        </Row>
        <Row i={3} does="pin" or="unpin">
          <Key cap="p">P</Key>
        </Row>
        <Row i={2} does="hide">
          <Key cap="h">H</Key>
        </Row>
        <Row i={1} does="change period">
          <Key cap="n">1</Key>
          <span className="-mx-px text-white/30">–</span>
          <Key cap="n">4</Key>
        </Row>
      </ul>
      <div className="flex items-center gap-2">
        <span className="flex w-14">
          {/* All there is of it at rest. Bigger to the pointer than it looks (the padding,
              taken back by the margin): a 20px tag in a corner is a small thing to land on.
              The keyboard's ring is drawn in from that padding, 3px off the tag. */}
          <button type="button" aria-label="Keyboard shortcuts" aria-expanded={false} aria-controls="legend-keys" aria-keyshortcuts="?" className="pointer-events-auto -m-2 cursor-pointer p-2 focus-visible:-outline-offset-[5px]">
            <Key cap="help">?</Key>
          </button>
        </span>
        <span className="legend-word">dismiss</span>
      </div>
    </aside>
  )
}
