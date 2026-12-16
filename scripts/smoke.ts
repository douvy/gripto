// Checks the page in a real browser, the way a visitor uses it: what the unit tests in
// src/lib cannot see (a dragged card that leaves the pointer, a card that jumps when opened).
// Against a server that is already running, in the Chrome that is installed:
//   pnpm smoke                          # http://localhost:3000
//   pnpm smoke http://localhost:3001
// At a laptop's size, a large monitor's (where the page is drawn larger: src/app/scale.ts)
// and two phones'. Nothing is installed for it: Chrome is driven over its own debugging
// protocol. It reads the page and presses it, and changes nothing but its own browser's
// cookie. Run by hand before a push, not in CI: the page needs CoinMarketCap's key.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const URL_AT = process.argv[2] ?? 'http://localhost:3000'
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
/** The gap a card is left from the header and from the window's foot: flip-list.tsx's UNDER. */
const UNDER = 16

type Size = { name: string; w: number; h: number; phone?: boolean; larger?: boolean }
const SIZES: Size[] = [
  { name: 'laptop 1440×900', w: 1440, h: 900 },
  { name: 'monitor 2560×1440', w: 2560, h: 1440, larger: true },
  { name: 'phone 390×844', w: 390, h: 844, phone: true },
  { name: 'phone 430×932', w: 430, h: 932, phone: true },
]

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

/** Asks until the answer is not null or false, or `ms` have passed: then the last answer. */
async function until<T>(ask: () => Promise<T>, ms = 8000): Promise<T> {
  const end = Date.now() + ms
  for (;;) {
    const got = await ask()
    if ((got !== null && got !== false) || Date.now() > end) return got
    await sleep(100)
  }
}

type Message = {
  id?: number
  result?: unknown
  error?: { message: string }
  method?: string
  params?: { type?: string; args?: { value?: unknown; description?: string }[]; exceptionDetails?: { text: string; exception?: { description?: string } } }
}
type Evaluated<T> = { result: { value: T }; exceptionDetails?: { text: string; exception?: { description?: string } } }

/** A headless Chrome of its own, with a profile of its own, showing one page of `size`. */
async function browser(size: Size) {
  const profile = await mkdtemp(join(tmpdir(), 'gripto-smoke-'))
  // Port 0: Chrome takes a free one (on this machine's own address only), and writes which in
  // its profile. The rest keep it from asking Google for anything in the background.
  const quiet = ['--no-first-run', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-default-apps']
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', ...quiet, 'about:blank'], { stdio: 'ignore' })
  let failed: Error | null = null
  chrome.on('error', (e) => (failed = e))
  const close = async () => {
    chrome.kill()
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
  const socket = await until(async () => {
    if (failed) throw new Error(`Chrome did not start (${CHROME}): ${failed.message}. Set CHROME to where it is.`)
    try {
      const port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]
      const pages = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as { type: string; webSocketDebuggerUrl: string }[]
      return pages.find((p) => p.type === 'page')?.webSocketDebuggerUrl ?? null
    } catch {
      return null // not up yet
    }
  }, 20000)
  if (!socket) {
    await close()
    throw new Error(`Chrome did not start (${CHROME}). Set CHROME to where it is.`)
  }

  const ws = new WebSocket(socket)
  await new Promise((opened) => (ws.onopen = opened))
  let sent = 0
  const waiting = new Map<number, { done: (result: unknown) => void; fail: (e: Error) => void }>()
  /** What the page said went wrong: an exception nothing caught, or a console.error. */
  const errors: string[] = []
  ws.onmessage = (event) => {
    const m = JSON.parse(String(event.data)) as Message
    const asked = m.id === undefined ? undefined : waiting.get(m.id)
    if (m.id !== undefined && asked) {
      waiting.delete(m.id)
      if (m.error) asked.fail(new Error(m.error.message))
      else asked.done(m.result)
    } else if (m.method === 'Runtime.exceptionThrown' && m.params?.exceptionDetails) {
      const d = m.params.exceptionDetails
      errors.push(`${d.text} ${d.exception?.description ?? ''}`.trim().slice(0, 300))
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
      errors.push((m.params.args ?? []).map((a) => String(a.value ?? a.description ?? '')).join(' ').slice(0, 300))
    }
  }
  const send = <T = unknown>(method: string, params: object = {}) =>
    new Promise<T>((done, fail) => {
      waiting.set(++sent, { done: done as (result: unknown) => void, fail })
      ws.send(JSON.stringify({ id: sent, method, params }))
    })

  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: size.w, height: size.h, deviceScaleFactor: size.phone ? 3 : 1, mobile: !!size.phone })
  if (size.phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true })

  /**
   * Runs `fn` in the page, with `args`, and gives back what it returns. It is sent as its
   * source, so it can use nothing from this file: only its arguments and the page.
   */
  const run = async <A extends unknown[], T>(fn: (...args: A) => T, ...args: A): Promise<T> => {
    const r = await send<Evaluated<T>>('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(`in the page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`)
    return r.result.value
  }
  const mouse = (type: string, x: number, y: number, held: boolean) =>
    send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: held ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 })

  return {
    run,
    errors,
    close,
    /** Opens the page, and waits for the list to be in it. */
    async open(path = '/') {
      await send('Page.navigate', { url: URL_AT + path })
      await until(() => run(() => document.querySelectorAll('li[data-i]').length > 0).catch(() => false), 30000)
      await sleep(2000) // the cards' entrance, and React taking the page over
    },
    move: (x: number, y: number, held = false) => mouse('mouseMoved', x, y, held),
    down: (x: number, y: number) => mouse('mousePressed', x, y, true),
    up: (x: number, y: number) => mouse('mouseReleased', x, y, false),
    async click(x: number, y: number) {
      await mouse('mouseMoved', x, y, false)
      await mouse('mousePressed', x, y, true)
      await mouse('mouseReleased', x, y, false)
    },
    /** A finger down and up in one place. */
    async tap(x: number, y: number) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      await sleep(60)
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    },
    /** `modifiers`: 2 is Control. */
    async key(key: string, code: string, modifiers = 0) {
      const windowsVirtualKeyCode = key === 'Enter' ? 13 : key === 'Escape' ? 27 : 0
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers, windowsVirtualKeyCode, ...(key === 'Enter' ? { text: '\r' } : {}) })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, modifiers, windowsVirtualKeyCode })
    },
    type: (text: string) => send('Input.insertText', { text }),
  }
}
type Page = Awaited<ReturnType<typeof browser>>

// What follows up to `check` is run in the page (see `run`): each stands alone.

/** The page: how much larger it is drawn, and the edges a card is kept between. */
const view = () => ({
  ours: !!document.querySelector('[data-capy-peek]'),
  scale: Number(getComputedStyle(document.documentElement).zoom) || 1,
  header: document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0,
  foot: window.innerHeight,
  sideways: document.documentElement.scrollWidth > window.innerWidth,
})

/** The cards in the list that can be seen, in the page's order: pinned ones or the rest. */
const cards = (pinned: boolean) =>
  [...document.querySelectorAll<HTMLElement>('li[data-i]')]
    .filter((li) => li.offsetParent && li.hasAttribute('data-kept') === pinned)
    .map((li) => {
      const box = li.getBoundingClientRect()
      // Where to press it: on its name (clear of the logo, which turns, and of the small
      // chart), at the middle of its face (the part that shows when it is shut).
      const name = (li.querySelector('[data-lines]') ?? li).getBoundingClientRect()
      const face = (li.querySelector('[data-row]') ?? li).getBoundingClientRect()
      return { id: li.dataset.id ?? '', symbol: li.dataset.symbol ?? '', x: name.left + 8, y: face.top + face.height / 2, top: box.top, bottom: box.bottom }
    })

/** One card by its id: where it is, and whether it is open. */
const card = (id: string) => {
  const li = document.querySelector<HTMLElement>(`li[data-id="${id}"]`)
  if (!li) return null
  const box = li.getBoundingClientRect()
  return { top: box.top, bottom: box.bottom, open: li.hasAttribute('data-open') }
}

/** The card that is held, if one is: the middle of its face, and what it reads. */
const held = () => {
  const li = document.querySelector<HTMLElement>('li[data-flip-drag]')
  if (!li) return null
  const face = (li.querySelector('[data-row]') ?? li).getBoundingClientRect()
  return { middle: face.top + face.height / 2, says: li.querySelector('[data-readout]')?.textContent ?? '' }
}

/** How far the chosen period's box is from its chip, at the left and at the right. */
const chipOff = () => {
  const chip = document.querySelector('[data-period-nav] a[aria-current]')?.getBoundingClientRect()
  const box = document.querySelector('[data-period-nav] .period-cap')?.getBoundingClientRect()
  return chip && box ? Math.max(Math.abs(chip.left - box.left), Math.abs(chip.right - box.right)) : null
}

/** The open card's chart: where it is, and where its hairline stands (null: not showing). */
const chart = (id: string) => {
  const slot = document.querySelector(`li[data-id="${id}"] [data-spark]`)
  const hair = slot?.querySelector<SVGElement>('[data-hair]')
  if (!slot || !hair) return null
  const box = slot.getBoundingClientRect()
  const line = hair.getBoundingClientRect()
  return { left: box.left, width: box.width, y: box.top + box.height / 2, hair: line.height > 0 ? line.left + line.width / 2 : null }
}

const dialog = () => {
  const box = document.querySelector('[role="dialog"]')?.getBoundingClientRect()
  return box ? { top: box.top, bottom: box.bottom } : null
}

const setCookie = (cookie: string) => {
  document.cookie = cookie
}

const scrollDown = (to: number) => window.scrollTo(0, to)

// The checks. Each gives null when it holds, or what it found instead.

type Check = [what: string, found: string | null]
const near = (a: number, b: number, by: number) => Math.abs(a - b) <= by
const px = (n: number) => Math.round(n * 10) / 10

type View = ReturnType<typeof view>

/** The page is open, and is as `v` says. */
async function desktop(p: Page, size: Size, v: View): Promise<Check[]> {
  const out: Check[] = []
  const list = await p.run(cards, false)
  out.push(['the list is there', list.length >= 10 ? null : `${list.length} cards`])
  out.push([size.larger ? 'the page is drawn larger' : 'the page is drawn at its own size', (size.larger ? v.scale > 1 : v.scale === 1) ? null : `zoom ${v.scale}`])
  out.push(['no sideways scroll', v.sideways ? 'the page is wider than the window' : null])

  const off = await p.run(chipOff)
  out.push(["the chosen period's box is on its chip", off !== null && off <= 1.5 ? null : `off by ${off === null ? 'nothing to measure' : px(off)}px`])

  // A card dragged over the next: it stays under the pointer and reads that coin's cap.
  const [from, to] = [list[5], list[6]]
  await p.move(from.x, from.y)
  await p.down(from.x, from.y)
  for (let i = 1; i <= 16; i++) {
    await p.move(from.x, from.y + ((to.y - from.y) * i) / 16, true)
    await sleep(30)
  }
  await sleep(900) // the card's spring settles
  const h = await p.run(held)
  out.push(['a dragged card stays under the pointer', h && near(h.middle, to.y, 3) ? null : h ? `pointer at ${px(to.y)}, card's middle at ${px(h.middle)}` : 'no card was lifted'])
  out.push(['it reads the cap of the coin under it', h?.says.includes(`at ${to.symbol} cap`) ? null : `over ${to.symbol} it reads "${h?.says ?? ''}"`])
  await p.up(from.x, to.y)
  const down = await until(async () => (await p.run(held)) === null, 4000)
  out.push(['let go, it goes home', down ? null : 'a card is still held'])
  await sleep(600)

  // A card that is whole in the window opens where it is.
  const second = list[1]
  await p.click(second.x, second.y)
  await until(async () => (await p.run(card, second.id))?.open ?? false)
  await sleep(900)
  const opened = await p.run(card, second.id)
  out.push(['a card in view opens where it is', opened?.open && near(opened.top, second.top, 1) ? null : opened?.open ? `its top went from ${px(second.top)} to ${px(opened.top)}` : 'it did not open'])

  // One at the window's foot, while the first shuts above it: it stays where it is if it is
  // then whole, and otherwise comes up by as much as its foot is cut off, and no more. Down
  // the page first: at the page's top there is no scroll to give back for the card that
  // shuts, and the one pressed can only go up with the page.
  await p.run(scrollDown, 700 * v.scale)
  await sleep(500)
  const now = await p.run(cards, false)
  const low = now.filter((c) => c.bottom < v.foot - 4).pop()
  if (!low) out.push(['a card at the foot opens whole, and moves no more than it must', 'no card to press'])
  else {
    await p.click(low.x, low.y)
    await until(async () => (await p.run(card, low.id))?.open ?? false)
    await sleep(1100)
    const c = await p.run(card, low.id)
    const edge = v.foot - UNDER * v.scale
    const right = !!c?.open && (near(c.bottom, edge, 2) || (near(c.top, low.top, 1) && c.bottom <= edge))
    out.push(['a card at the foot opens whole, and moves no more than it must', right ? null : c?.open ? `its top went from ${px(low.top)} to ${px(c.top)}, its foot is at ${px(c.bottom)}, the edge at ${px(edge)}` : 'it did not open'])

    // Its chart: the hairline is under the pointer. Put on the hairline, the pointer leaves it be.
    const drawn = await until(() => p.run(chart, low.id), 10000)
    if (!drawn) out.push(["the chart's hairline is under the pointer", 'the chart did not draw'])
    else {
      await p.move(drawn.left + drawn.width * 0.45, drawn.y)
      const first = await until(async () => (await p.run(chart, low.id))?.hair ?? null, 3000)
      if (first === null) out.push(["the chart's hairline is under the pointer", 'no hairline showed'])
      else {
        await p.move(first, drawn.y + 3)
        await sleep(300)
        const again = (await p.run(chart, low.id))?.hair ?? null
        out.push(["the chart's hairline is under the pointer", again !== null && near(again, first, 0.6) ? null : `pointer at ${px(first)}, hairline at ${again === null ? 'nowhere' : px(again)}`])
      }
    }
  }

  // Search: the coin found comes to rest a gap under the header.
  const far = now[Math.min(30, now.length - 1)]
  await p.key('k', 'KeyK', 2)
  const box = await until(() => p.run(dialog), 3000)
  out.push(['search opens inside the window', box && box.top >= 0 && box.bottom <= v.foot ? null : box ? `from ${px(box.top)} to ${px(box.bottom)} of ${v.foot}` : 'it did not open'])
  await p.type(far.symbol)
  await sleep(700)
  await p.key('Enter', 'Enter')
  await until(async () => (await p.run(card, far.id))?.open ?? false)
  await sleep(1500) // the jump, then the card's opening
  const found = await p.run(card, far.id)
  const rest = v.header + UNDER * v.scale
  out.push(['a coin found by search rests under the header', found?.open && near(found.top, rest, 2) ? null : found?.open ? `${far.symbol}'s top is at ${px(found.top)}, wanted ${px(rest)}` : `${far.symbol} did not open`])

  // Pinned: three, the first dragged under the third. The order is the new one, and is kept.
  const pins = now.slice(0, 3)
  await p.run(setCookie, `gripto-kept=${pins.map((c) => c.id).join('.')}; path=/; max-age=600`)
  await p.open()
  const before = await p.run(cards, true)
  if (before.length !== 3) out.push(['three coins pin', `${before.length} are pinned`])
  else {
    const [a, c] = [before[0], before[2]]
    const end = c.y + 6 * v.scale
    await p.move(a.x, a.y)
    await p.down(a.x, a.y)
    for (let i = 1; i <= 16; i++) {
      await p.move(a.x, a.y + ((end - a.y) * i) / 16, true)
      await sleep(30)
    }
    await sleep(700)
    const mid = await p.run(held)
    out.push(['a pinned card stays under the pointer', mid && near(mid.middle, end, 3) ? null : mid ? `pointer at ${px(end)}, card's middle at ${px(mid.middle)}` : 'no card was lifted'])
    await p.up(a.x, end)
    await sleep(2500) // the list comes back from the server
    const want = [before[1].symbol, before[2].symbol, before[0].symbol].join(' ')
    const after = (await p.run(cards, true)).map((k) => k.symbol).join(' ')
    out.push(['dropped under the third, it is the third', after === want ? null : `wanted ${want}, it is ${after}`])
    await p.open()
    const kept = (await p.run(cards, true)).map((k) => k.symbol).join(' ')
    out.push(['the new order is kept on reload', kept === want ? null : `wanted ${want}, it is ${kept}`])
  }
  return out
}

async function phone(p: Page, v: View): Promise<Check[]> {
  const out: Check[] = []
  const list = await p.run(cards, false)
  out.push(['the list is there', list.length >= 10 ? null : `${list.length} cards`])
  out.push(['the page is drawn at its own size', v.scale === 1 ? null : `zoom ${v.scale}`])
  out.push(['no sideways scroll', v.sideways ? 'the page is wider than the window' : null])
  const second = list[1]
  await p.tap(second.x, second.y)
  await until(async () => (await p.run(card, second.id))?.open ?? false)
  await sleep(900)
  const opened = await p.run(card, second.id)
  out.push(['a tapped card opens where it is', opened?.open && near(opened.top, second.top, 1) ? null : opened?.open ? `its top went from ${px(second.top)} to ${px(opened.top)}` : 'it did not open'])
  out.push(['and is whole in the window', opened && opened.bottom <= v.foot ? null : `its foot is at ${opened ? px(opened.bottom) : '?'} of ${v.foot}`])
  return out
}

const wrong = (why: string): never => {
  console.error(`${why} Start it (pnpm dev), or give its address: pnpm smoke http://localhost:3001`)
  process.exit(1)
}
await fetch(URL_AT).catch(() => wrong(`No server answers at ${URL_AT}.`))

let failures = 0
for (const size of SIZES) {
  const p = await browser(size)
  let checks: Check[]
  try {
    await p.open()
    const v = await p.run(view)
    if (!v.ours) {
      await p.close()
      wrong(`The page at ${URL_AT} is not gripto's.`)
    }
    checks = size.phone ? await phone(p, v) : await desktop(p, size, v)
    checks.push(['nothing went wrong in the console', p.errors.length ? p.errors.join(' | ') : null])
  } catch (e) {
    checks = [['the checks ran', e instanceof Error ? e.message : String(e)]]
  } finally {
    await p.close()
  }
  console.log(`\n${size.name}`)
  for (const [what, found] of checks) {
    if (found) failures++
    console.log(found ? `  FAIL  ${what}: ${found}` : `  ok    ${what}`)
  }
}
console.log(failures ? `\n${failures} failed` : '\nall passed')
process.exit(failures ? 1 : 0)
