import type { Action } from './store'

// taps that change the score or use something up.
// Shootout kicks aren't here, since that button turns off after each kick
const GUARDED = ['score', 'point', 'goal', 'timeout']
const GAP_MS = 300

// blocks an accidental double tap: the same action twice, faster than anyone means to
export function makeTapGuard() {
  let lastKey = ''
  let lastAt = -Infinity
  return (a: Action, now: number): boolean => {
    if (!GUARDED.includes(a.do)) {
      lastKey = ''
      return true
    }
    const key = JSON.stringify({ ...a, now: 0 })
    if (key === lastKey && now - lastAt < GAP_MS) return false
    lastKey = key
    lastAt = now
    return true
  }
}
