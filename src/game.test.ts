import { describe, expect, it } from 'vitest'
import { afterBuzzer, fmtClock, inStopWindow, mercy, replay, type Cfg, type FoulKind, type Play } from './game'
import { init, leftMs, reduce, type State } from './store'

const cfg: Cfg = {
  sport: 'basketball',
  format: 'outdoor',
  names: { home: 'Blue', away: 'Orange' },
  clrs: { home: 'blue', away: 'orange' },
  playoff: false,
  coRec: false,
}
let id = 0
const score = (side: 'home' | 'away', pts: number): Play => ({ id: ++id, at: 0, type: 'score', side, pts })
const foul = (num: string | null = null, kind: FoulKind = 'common'): Play => ({ id: ++id, at: 0, type: 'foul', side: 'home', kind, num })
const timeout = (): Play => ({ id: ++id, at: 0, type: 'timeout', side: 'home' })
const period = (): Play => ({ id: ++id, at: 0, type: 'period' })
const fouls = (n: number) => Array.from({ length: n }, () => foul())
const lastNote = (log: Play[]) => replay(log, cfg).notes[log.at(-1)!.id]

describe('team fouls', () => {
  it('gives no shots through 6', () => expect(lastNote(fouls(6))).toContain('no shots'))
  it('gives 1-and-1 on 7 through 9', () => {
    expect(lastNote(fouls(7))).toContain('shoots 1-and-1')
    expect(lastNote(fouls(9))).toContain('shoots 1-and-1')
  })
  it('gives 2 shots from 10 on', () => expect(lastNote(fouls(10))).toMatch(/shoots 2$/))
  it('never gives shots on an offensive foul', () =>
    expect(lastNote([...fouls(9), foul(null, 'offensive')])).toContain('no shots'))
  it('resets at halftime but carries into OT', () => {
    expect(replay([...fouls(8), period()], cfg).home.fouls).toBe(0)
    expect(replay([period(), ...fouls(8), period()], cfg).home.fouls).toBe(8)
  })
})

describe('player fouls', () => {
  it('fouls out on the 5th, counting across halves', () => {
    const log = [foul('23'), foul('23'), foul('23'), period(), foul('23')]
    expect(replay(log, cfg).home.players['23'].out).toBe(false)
    log.push(foul('23'))
    expect(replay(log, cfg).home.players['23'].out).toBe(true)
    expect(lastNote(log)).toContain('#23 has fouled out')
  })
  it('ejects on 2 technicals', () => expect(lastNote([foul('4', 'technical'), foul('4', 'technical')])).toContain('ejected'))
  it('ejects on 1 flagrant', () => expect(lastNote([foul('4', 'flagrant')])).toContain('ejected'))
  it('keeps 0 and 00 apart', () =>
    expect(Object.keys(replay([foul('0'), foul('00')], cfg).home.players)).toHaveLength(2))
})

describe('timeouts', () => {
  it('gives 2 per game, not per half', () => expect(replay([timeout(), period()], cfg).home.timeouts).toBe(1))
  it('gives 1 in OT with no carryover', () => expect(replay([period(), period()], cfg).home.timeouts).toBe(1))
})

describe('mercy rule', () => {
  const up = (n: number) => [score('home', n)]
  it('ends at 35 from halftime on', () => {
    expect(mercy(replay(up(35), cfg), 60_000)).toBeNull()
    expect(mercy(replay(up(35), cfg), 0)).not.toBeNull()
    expect(mercy(replay([...up(35), period()], cfg), 900_000)).not.toBeNull()
    expect(mercy(replay([...up(34), period()], cfg), 900_000)).toBeNull()
  })
  it('ends at 20 with 2 min left', () => {
    const g = replay([...up(20), period()], cfg)
    expect(mercy(g, 120_001)).toBeNull()
    expect(mercy(g, 120_000)).not.toBeNull()
  })
})

describe('end of a period', () => {
  const tied = replay([period()], cfg)
  it('lets regular season games tie', () => expect(afterBuzzer(tied, false)).toBe('end'))
  it('sends tied playoff games to OT', () => expect(afterBuzzer(tied, true)).toBe('ot'))
  it('ends a playoff game with a winner', () =>
    expect(afterBuzzer(replay([period(), score('away', 1)], cfg), true)).toBe('end'))
})

describe('clock', () => {
  it('uses a 1 min stop window in the 1st half and 2 min after', () => {
    expect(inStopWindow(1, 60_001)).toBe(false)
    expect(inStopWindow(1, 60_000)).toBe(true)
    expect(inStopWindow(2, 120_000)).toBe(true)
    expect(inStopWindow(3, 120_000)).toBe(true)
  })
  it('formats time', () => {
    expect(fmtClock(1_200_000)).toBe('20:00')
    expect(fmtClock(65_000)).toBe('1:05')
    expect(fmtClock(9_430)).toBe('9.4')
    expect(fmtClock(-5)).toBe('0:00')
  })
})

describe('store', () => {
  const live = (): State => reduce(init, { do: 'start', cfg })

  it('counts down only while running', () => {
    let s = reduce(live(), { do: 'clock', on: true, now: 1000 })
    expect(leftMs(s.clock, 11_000)).toBe(1_190_000)
    s = reduce(s, { do: 'clock', on: false, now: 11_000 })
    expect(leftMs(s.clock, 99_000)).toBe(1_190_000)
  })
  it('stops the clock and starts a rest timer on a timeout', () => {
    let s = reduce(live(), { do: 'clock', on: true, now: 0 })
    s = reduce(s, { do: 'timeout', side: 'home', now: 5000 })
    expect(s.clock.since).toBeNull()
    expect(s.rest?.endsAt).toBe(65_000)
  })
  it('refuses a timeout when none are left', () => {
    let s = live()
    for (let i = 0; i < 3; i++) s = reduce(s, { do: 'timeout', side: 'home', now: i })
    expect(s.log).toHaveLength(2)
  })
  it('undoes a score without touching the clock', () => {
    let s = reduce(live(), { do: 'clock', on: true, now: 0 })
    s = reduce(s, { do: 'score', side: 'home', pts: 2, now: 1000 })
    s = reduce(s, { do: 'undo', now: 4000 })
    expect(s.log).toHaveLength(0)
    expect(leftMs(s.clock, 4000)).toBe(1_196_000)
  })
  it('puts the old clock back when a new half is undone', () => {
    let s = reduce(live(), { do: 'setClock', ms: 0 })
    s = reduce(s, { do: 'nextPeriod', now: 0 })
    expect(s.clock.left).toBe(1_200_000)
    s = reduce(s, { do: 'undo', now: 0 })
    expect(s.clock.left).toBe(0)
  })
  it('ignores "next period" while time is left', () => {
    expect(reduce(live(), { do: 'nextPeriod', now: 0 }).log).toHaveLength(0)
  })
  it('removes one play from the middle of the log', () => {
    let s = reduce(live(), { do: 'score', side: 'home', pts: 3, now: 0 })
    s = reduce(s, { do: 'score', side: 'away', pts: 2, now: 0 })
    s = reduce(s, { do: 'remove', id: s.log[0].id })
    expect(replay(s.log, cfg).home.score).toBe(0)
    expect(replay(s.log, cfg).away.score).toBe(2)
  })
})
