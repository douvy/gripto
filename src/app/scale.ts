// On a large screen the page is drawn larger, whole: CSS `zoom` on the root (globals.css,
// `html[data-scales]`). The layout, a style and a transform are then in the page's own px,
// and what the browser reports of the screen (an element's box, the pointer, the window's
// size, the scroll) is in screen px, `pageScale()` times as many. Code that takes a
// measurement of one kind and writes it as the other goes by these. Code that only sets
// one screen measurement against another (a box against the window) needs neither.

/** How many screen px a px of the page is: 1, or the stylesheet's `zoom` on a large screen. */
export const pageScale = (): number => (document.documentElement as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1

/** An element's box in the window, in the page's px: what a style or a transform is written in. */
export function pageBox(el: Element): DOMRect {
  const r = el.getBoundingClientRect()
  const z = pageScale()
  return z === 1 ? r : new DOMRect(r.x / z, r.y / z, r.width / z, r.height / z)
}

/**
 * Run before the page is painted (layout.tsx): marks a browser that scales a page the way
 * the standard says, which is the way all of the above is written for. `currentCSSZoom`
 * came in with it (Chrome 128, Firefox 126, Safari 26.4). An older Safari has a `zoom` of
 * its own, reports other numbers, and has no such property: there the page stays as it is.
 */
export const SCALE_BOOT = `if('currentCSSZoom'in document.documentElement)document.documentElement.setAttribute('data-scales','')`
