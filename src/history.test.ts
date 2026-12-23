import { describe, expect, it } from 'vitest'
import type { Cfg } from './game'
import { addGame, byDay, dayText, removeGame } from './history'
import { getResult, hasPlays, sportName } from './result'
import { fillIn, init, reduce, type Action, type State } from './store'
import { makeTapGuard } from './tapGuard'

const play = (s: State, ...actions: Action[]) => actions.reduce(reduce, s)
const NOON = new Date(2026, 11, 23, 12).getTime()
const HOUR = 3_600_000

const game = (id: number, end: number, cfg: Partial<Cfg> = {}, ...actions: Action[]) =>
  play(init, { do: 'start', now: id, cfg: { ...init.cfg, ...cfg } }, ...actions, { do: 'end', now: end })
const hoops = (id: number, end: number, pts = 2) => game(id, end, {}, { do: 'score', side: 'home', pts, now: id })

describe('past games', () => {
  it('keeps the newest first', () => {
    const list = addGame(addGame([], hoops(1, NOON)), hoops(2, NOON + HOUR))
    expect(list.map((g) => g.gameId)).toEqual([2, 1])
  })
  it('replaces a game that was reopened and fixed', () => {
    const first = hoops(1, NOON)
    const fixed = play(first, { do: 'reopen' }, { do: 'score', side: 'home', pts: 3, now: 0 }, { do: 'end', now: NOON + 1 })
    const list = addGame(addGame([], first), fixed)
    expect(list).toHaveLength(1)
    expect(getResult(list[0]).score.home).toBe(5)
  })
  it('skips a game with nothing in it', () => {
    expect(addGame([], game(1, NOON))).toHaveLength(0)
    const set = game(1, NOON, { sport: 'volleyball' }, { do: 'startSet', first: 'home' })
    const kickoff = game(1, NOON, { sport: 'soccer' }, { do: 'startPeriod', kick: 'home', now: 0 })
    expect([hasPlays(set), hasPlays(kickoff)]).toEqual([false, false])
  })
  it('deletes only the one you pick', () => {
    const list = addGame(addGame([], hoops(1, NOON)), hoops(2, NOON + HOUR))
    expect(removeGame(list, 1).map((g) => g.gameId)).toEqual([2])
  })
  it('groups by day', () => {
    const list = [hoops(3, NOON + HOUR), hoops(2, NOON), hoops(1, NOON - 24 * HOUR)]
    expect(byDay(list).map((d) => d.games.length)).toEqual([2, 1])
  })
  it('shares a day in the order it was played', () => {
    const text = dayText('Today', [hoops(2, NOON + HOUR, 3), hoops(1, NOON, 2)])
    expect(text.split('\n')).toEqual([
      'Today',
      '12:00 PM Basketball. Final: Blue 2, Orange 0',
      '1:00 PM Basketball. Final: Blue 3, Orange 0',
    ])
  })
  it('opens games saved by an older version', () => {
    const old = { phase: 'final', log: hoops(1, NOON).log, cfg: { names: init.cfg.names, clrs: init.cfg.clrs } } as unknown as State
    expect(getResult(fillIn(old)).score).toEqual({ home: 2, away: 0 })
  })
  it('names each kind of game', () => {
    expect(sportName(game(1, 0, { sport: 'soccer', format: 'indoor' }))).toBe('Indoor soccer')
    expect(sportName(game(1, 0, { sport: 'soccer', format: '3v3' }))).toBe('3v3 soccer')
  })
})

describe('double tap guard', () => {
  const two: Action = { do: 'score', side: 'home', pts: 2, now: 0 }
  it('blocks the same tap within 0.3 sec', () => {
    const ok = makeTapGuard()
    expect([ok(two, 0), ok(two, 200), ok(two, 600)]).toEqual([true, false, true])
  })
  it('lets different buttons through', () => {
    const ok = makeTapGuard()
    expect([ok(two, 0), ok({ ...two, side: 'away' }, 50), ok({ ...two, pts: 3 }, 100)]).toEqual([true, true, true])
  })
  it('lets both teams kick back to back in a shootout', () => {
    const ok = makeTapGuard()
    const miss: Action = { do: 'kick', made: false, now: 0 }
    expect([ok(miss, 0), ok(miss, 100)]).toEqual([true, true])
  })
  it('never blocks undo', () => {
    const ok = makeTapGuard()
    const undo: Action = { do: 'undo', now: 0 }
    expect([ok(undo, 0), ok(undo, 10), ok(undo, 20)]).toEqual([true, true, true])
  })
})
