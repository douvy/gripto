// What the capy acts with when it comes up from behind a card: the copy's size and the box
// that cuts it off, the eyes it is given, and how a movement is written down. And the one
// reaction that is played in two places: the bad news, behind the winner's card when every
// coin on screen is down (capy-peek.tsx), and behind the card of a page that is not there
// (lost.tsx).

// The copy is bigger than the header's capy (36px): it is further forward, and its eye has to
// be read.
export const SIZE = 52
// The box it comes up in: `LEFT` px of room behind the copy and the rest in front, for the
// dive. Its height is all that is ever seen of the copy.
export const BOX_W = 124
export const BOX_H = 48
export const LEFT = 30
// How far it comes up past the card's edge (px): the whole eye, with room under it. The hop
// on top of that is kept clear of the logo of the card above (clearance(), capy-peek.tsx).
export const UP = 31

export const INK = '#1a0906'
export const OUT = 'cubic-bezier(0.2, 0.8, 0.3, 1)' // arrives and settles
export const IN = 'cubic-bezier(0.5, 0, 0.9, 0.4)' // falls: slow, then fast
export const SOFT = 'ease-in-out'

// One value of one property at a time (ms). The easing is for the way from it to the next.
export type Key = [ms: number, value: string, easing?: string]

/**
 * Animates one property of one element over `total` ms. It holds the first value until its
 * time comes and the last one to the end.
 */
export function run(el: Element | null | undefined, prop: string, total: number, keys: Key[]): Animation | undefined {
  if (!el) return
  const list = [...keys]
  if (list[0][0] > 0) list.unshift([0, list[0][1]])
  if (list[list.length - 1][0] < total) list.push([total, list[list.length - 1][1]])
  const frames = list.map(([ms, value, easing]) => ({ offset: ms / total, [prop]: value, easing: easing ?? 'linear' }))
  return el.animate(frames, { duration: total, fill: 'both' })
}

// The header's capy has dived by now (ms): times up to this are its own, and are not moved.
const DIVED = 660

export type Track = typeof run

/**
 * `run`, for a reaction's own times. Each is written as if it began the moment the capy was
 * pressed; whoever plays it says how much later (or sooner) all that follows the dive is:
 * `lead` ms.
 */
export function tracker(lead: number): Track {
  return (el, prop, total, keys) => run(el, prop, total + lead, keys.map(([ms, value, easing]): Key => [ms > DIVED ? ms + lead : ms, value, easing]))
}

/** A value that changes at once at `ms`: from `a` to `b`. */
export const cut = (ms: number, a: string, b: string): Key[] => [
  [ms - 1, a],
  [ms, b],
]

export const xy = (x: number, y: number) => `${x}px ${y}px`
export const deg = (r: number) => `${r}deg`
export const to = (x: number, y: number, r = 0, sx = 1) => `translate(${x}px, ${y}px) rotate(${r}deg) scaleX(${sx})`

const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  return el
}

/**
 * Gives the copy the eyes it acts with. The drawing's eye (the lower part of an oval under a
 * flat lid) becomes `half`; over it, unseen until they are wanted, the oval whole with a
 * light in it (`wide`) and an arch (`glad`: shut, smiling). In the eye's own coordinates.
 *
 * Done once to a drawing: asked again of one that has them (lost.tsx plays on the drawing
 * that is in the page, and React runs an effect twice in development), it gives the same
 * ones back.
 */
export function rig(twin: SVGSVGElement) {
  const eye = twin.querySelector<SVGGElement>('.capy-eye')
  const inner = eye?.firstElementChild
  if (!eye || !inner) return null
  const made = inner.querySelector<SVGGElement>(':scope > [data-eye="half"]')
  const half = made ?? svg('g', { 'data-eye': 'half' })
  const wide = inner.querySelector<SVGGElement>(':scope > [data-eye="wide"]') ?? svg('g', { 'data-eye': 'wide' })
  const glad = inner.querySelector<SVGPathElement>(':scope > [data-eye="glad"]') ?? svg('path', { 'data-eye': 'glad', d: 'M95.5 89C98.5 79.5 109.5 79 113 90', fill: 'none', stroke: INK, 'stroke-width': 3.8, 'stroke-linecap': 'round' })
  // The lid's bar, which tilts into a worried brow.
  const brow = (made ?? inner).querySelector<SVGPathElement>('path')
  if (made) return { eye, half, wide, glad, brow }
  half.append(...inner.children)
  wide.append(
    svg('ellipse', { cx: 104, cy: 85, rx: 7.6, ry: 8.8, transform: 'rotate(7 104 85)', fill: INK }),
    svg('circle', { cx: 107, cy: 81.2, r: 2.4, fill: '#fff7ea' }),
  )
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

// The bad news, in its own times (ms): when the head goes, when the coin starts down its
// nose, and what follows.
const DROOP = 3500
const SLIDE = DROOP + 420
// Behind a card of the list it then goes down the way it came.
const GONE = 4850
// Behind the card of a page that is not there it has nowhere to go back to: it stays, and
// after a while lifts its head again. `SETTLED`: it is as it was before it looked, with no
// coin; the next one can drop onto it (lost.tsx).
const LIFT = 5200
export const SETTLED = LIFT + 700

/**
 * Bad news, the copy's part. As far as the ear, and no further for a while. Then the rest.
 * It looks. The brow goes, then the ear, then the head. The coin slides down its nose and
 * falls behind the card. It does not look at it.
 *
 * `T`: how long the whole reaction is. `stays`: it does not go down again (see LIFT).
 */
export function dismay(twin: SVGSVGElement | null, track: Track, T: number, stays = false): (Animation | undefined)[] {
  const r = twin && rig(twin)
  return [
    track(twin, 'translate', T, [[1000, xy(3, 16), SOFT], [1900, xy(1, -12)], [2300, xy(1, -12), SOFT], [2900, xy(0, -UP)],
      // It looks. Then the head goes down at the nose, and stays.
      [DROOP, xy(0, -UP), SOFT], [DROOP + 600, xy(1, -UP + 1)],
      ...(stays ? ([[LIFT, xy(1, -UP + 1), SOFT], [LIFT + 500, xy(0, -UP)]] satisfies Key[]) : ([[GONE, xy(1, -UP + 1), 'cubic-bezier(0.45, 0, 0.7, 0.6)'], [GONE + 500, xy(4, 18)]] satisfies Key[]))]),
    track(twin, 'rotate', T, [[1000, deg(-5), SOFT], [2300, deg(-5), SOFT], [2900, deg(0)], [DROOP, deg(0), SOFT], [DROOP + 600, deg(8)],
      ...(stays ? ([[LIFT, deg(8), SOFT], [LIFT + 500, deg(0)]] satisfies Key[]) : ([[GONE, deg(8), 'ease-in'], [GONE + 500, deg(15)]] satisfies Key[]))]),
    track(twin, 'scale', T, [[DROOP, '1 1', SOFT], [DROOP + 600, '1.02 0.97'], ...(stays ? ([[LIFT, '1.02 0.97', SOFT], [LIFT + 500, '1 1']] satisfies Key[]) : [])]),

    // The eye goes to the figure. The brow goes up at the nose. A long blink, and it does not
    // open all the way again.
    track(r?.half, 'transform', T, [[3000, 'translate(0px, 0px)', SOFT], [3160, 'translate(1.6px, 1.2px)'], ...(stays ? ([[LIFT + 100, 'translate(1.6px, 1.2px)', SOFT], [LIFT + 400, 'translate(0px, 0px)']] satisfies Key[]) : [])]),
    track(r?.brow, 'transform', T, [[3200, 'rotate(0deg)', SOFT], [3480, 'rotate(-13deg) translateY(-1px)'], ...(stays ? ([[LIFT + 100, 'rotate(-13deg) translateY(-1px)', SOFT], [LIFT + 400, 'rotate(0deg)']] satisfies Key[]) : [])]),
    // The ear goes back, slowly. (And comes forward again a little past where it sits.)
    track(twin?.querySelector('.capy-ear-b'), 'transform', T, [[3350, 'rotate(0deg)', SOFT], [DROOP + 560, 'rotate(-30deg)'], ...(stays ? ([[LIFT, 'rotate(-30deg)', SOFT], [LIFT + 450, 'rotate(3deg)', SOFT], [LIFT + 560, 'rotate(0deg)']] satisfies Key[]) : [])]),
    // The coin: down the nose, slowly, to the end of it, and off.
    track(twin?.querySelector('.capy-coin'), 'transform', T, [[SLIDE, to(0, 0), 'cubic-bezier(0.5, 0, 0.8, 0.5)'], [SLIDE + 480, to(34, 12, 24), 'cubic-bezier(0.5, 0, 0.9, 0.5)'], [SLIDE + 720, to(62, 170, 110)]]),
    // Its light on the forehead goes with it: seen only where the copy stays.
    stays ? track(twin?.querySelector('.capy-shadow'), 'opacity', T, [[SLIDE + 200, '0.3', SOFT], [SLIDE + 480, '0']]) : undefined,
  ]
}
