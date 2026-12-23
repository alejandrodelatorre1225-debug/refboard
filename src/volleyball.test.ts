import { describe, expect, it } from 'vitest'
import type { Cfg, Side } from './game'
import { init, reduce, type State } from './store'
import { matchSummary, nextFirst, pointAlert, replayMatch, sidesSwitched, whoWonSet } from './volleyball'

const cfg: Cfg = { ...init.cfg, sport: 'volleyball' }
const match = (s: State) => replayMatch(s.vlog, cfg)
const start = (first: Side = 'home') => reduce(reduce(init, { do: 'start', cfg }), { do: 'startSet', first })
const pts = (s: State, side: Side, n: number) => {
  for (let i = 0; i < n; i++) s = reduce(s, { do: 'point', side, now: 0 })
  return s
}
const nextSet = (s: State, first: Side = 'home') => reduce(s, { do: 'startSet', first })

describe('winning a set', () => {
  const won = (home: number, away: number, setNo = 1) => whoWonSet({ home, away }, setNo)
  it('needs 25 and a 2-point lead', () => {
    expect(won(25, 23)).toBe('home')
    expect(won(25, 24)).toBeNull()
    expect(won(24, 26)).toBe('away')
  })
  it('ends at the 30 cap with a 1-point lead', () => {
    expect(won(29, 28)).toBeNull()
    expect(won(30, 29)).toBe('home')
  })
  it('plays set 3 to 15 with a 20 cap', () => {
    expect(won(15, 13, 3)).toBe('home')
    expect(won(15, 14, 3)).toBeNull()
    expect(won(19, 20, 3)).toBe('away')
  })
})

describe('serving', () => {
  it('goes to whoever won the rally', () => {
    const s = start('home')
    expect(match(s).serving).toBe('home')
    const after = pts(s, 'away', 1)
    expect(match(after).serving).toBe('away')
    expect(match(after).notes[after.vlog.at(-1)!.id].text).toContain('side out')
  })
  it('gives set 2 to the team that did not serve first in set 1', () => {
    const s = nextSet(pts(start('home'), 'home', 25), 'home') // the wrong team is ignored
    expect(match(s).sets[1].first).toBe('away')
  })
  it('uses a coin toss for sets 1 and 3', () => {
    expect(nextFirst(replayMatch([], cfg))).toBe('toss')
    expect(nextFirst(match(pts(nextSet(pts(start(), 'home', 25)), 'away', 25)))).toBe('toss')
  })
})

describe('the match', () => {
  it('ends at 2 sets', () => {
    const s = pts(nextSet(pts(start(), 'home', 25)), 'home', 25)
    expect(match(s).winner).toBe('home')
    expect(nextSet(s)).toBe(s)
    expect(matchSummary(match(s), cfg)).toBe('Final: Blue beat Orange 2-0 (25-0, 25-0)')
  })
  it('lists the winner first when the away team wins', () => {
    const s = pts(nextSet(pts(start(), 'away', 25)), 'away', 25)
    expect(matchSummary(match(s), cfg)).toBe('Final: Orange beat Blue 2-0 (25-0, 25-0)')
  })
  it('ignores points after a set is won', () => {
    expect(match(pts(start(), 'home', 27)).sets[0].home).toBe(25)
  })
  it('switches sides after set 1', () => {
    const s = pts(start(), 'home', 25)
    expect(sidesSwitched(match(s))).toBe(false)
    expect(sidesSwitched(match(nextSet(s)))).toBe(true)
  })
  it('calls set point and match point', () => {
    let s = pts(start(), 'home', 24)
    expect(pointAlert(match(s), 'home')).toBe('Set point')
    expect(pointAlert(match(s), 'away')).toBeNull()
    s = pts(nextSet(pts(s, 'home', 1)), 'home', 24)
    expect(pointAlert(match(s), 'home')).toBe('Match point')
  })
  it('calls set point for both teams at 29-29', () => {
    let s = pts(pts(start(), 'home', 24), 'away', 24)
    for (let i = 0; i < 5; i++) s = pts(pts(s, 'home', 1), 'away', 1)
    expect(match(s).sets[0]).toMatchObject({ home: 29, away: 29 })
    expect(pointAlert(match(s), 'home')).toBe('Set point')
    expect(pointAlert(match(s), 'away')).toBe('Set point')
  })
})

describe('timeouts and fixes', () => {
  const timeout = (s: State) => reduce(s, { do: 'timeout', side: 'home', now: 0 })
  it('gives 2 per match, not per set', () => {
    let s = nextSet(pts(timeout(start()), 'home', 25))
    expect(match(s).timeouts.home).toBe(1)
    s = timeout(timeout(s))
    expect(match(s).timeouts.home).toBe(0)
  })
  it('undoes the point that won a set', () => {
    const s = reduce(pts(start(), 'home', 25), { do: 'undo', now: 0 })
    expect(match(s).setWinner).toBeNull()
    expect(s.rest).toBeNull()
  })
  it('only removes plays from the current set', () => {
    const s = pts(nextSet(pts(start(), 'home', 25)), 'away', 2)
    expect(reduce(s, { do: 'remove', id: s.vlog[3].id }).vlog).toHaveLength(s.vlog.length)
    expect(match(reduce(s, { do: 'remove', id: s.vlog.at(-1)!.id })).sets[1].away).toBe(1)
  })
})
