// A coin's logo, spun about its upright axis by a flick (flip-list.tsx). Angles are in
// degrees, 0 is face-on, and speeds are in degrees per millisecond.

/** How far the coin turns for each px the pointer moves across it. */
export const DEG_PER_PX = 3
/** The fastest a flick can send it: about six and a half turns a second. */
export const MAX_SPEED = 2.4
// How far a coin let go at 1 deg/ms goes before it stops. It slows at a steady rate, as a
// thing does under friction, so the way takes twice this long.
const COAST = 600
// It goes this far past face-on, then comes back.
const OVER = 4
/** How long the coming back takes (ms). */
export const BACK = 220
// A coin let go with no speed, or one that falls back the way it came, takes this long.
const FALL = 400

/** One spin: from `from`, slowing to a stop at `peak` after `ms`, then back to `to`. */
export type Spin = { from: number; peak: number; to: number; ms: number }

/**
 * Where a coin at `angle`, let go at speed `v`, comes to rest: the face-on turn nearest to
 * where its speed would carry it. A weak flick does not make the half turn and falls back.
 */
export function plan(angle: number, v: number): Spin {
  const speed = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, v))
  const to = Math.round((angle + speed * COAST) / 360) * 360
  const way = to - angle
  // Past face-on in the direction it is going; less after a short way, none after none.
  const peak = to + Math.sign(way) * Math.min(OVER, Math.abs(way) * 0.1)
  // Slowing steadily from `speed` to nothing over the way takes 2 * way / speed: the coin
  // leaves the finger at the speed the finger had.
  const carried = speed !== 0 && Math.sign(speed) === Math.sign(way)
  const ms = carried ? Math.max(300, Math.min(2000, (2 * Math.abs(peak - angle)) / Math.abs(speed))) : FALL
  return { from: angle, peak, to, ms }
}

/** The coin's angle `t` ms into a spin. */
export function at(s: Spin, t: number): number {
  if (t < s.ms) {
    const left = 1 - Math.max(0, t) / s.ms
    return s.from + (s.peak - s.from) * (1 - left * left)
  }
  const u = Math.min(1, (t - s.ms) / BACK)
  return s.peak + (s.to - s.peak) * u * u * (3 - 2 * u)
}

/**
 * The pointer's speed (px/ms) as it let go at `now`, from where it was over the last tenth
 * of a second. A pointer that stopped before it let go has none.
 */
export function speed(samples: { t: number; x: number }[], now: number): number {
  const last = samples[samples.length - 1]
  if (!last || now - last.t > 80) return 0
  const first = samples.find((s) => last.t - s.t <= 100) ?? last
  return last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0
}
