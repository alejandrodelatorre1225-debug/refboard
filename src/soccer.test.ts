import { describe, expect, it } from 'vitest'
import type { Cfg, Side } from './game'
import type { SoccerFormat } from './rules'
import * as soc from './soccer'
import { init, leftMs, reduce, type Action, type State } from './store'

const MIN = 60_000
const play = (s: State, ...actions: Action[]) => actions.reduce(reduce, s)
const start = (format: SoccerFormat, opts: Partial<Cfg> = {}) =>
  play(init, { do: 'start', cfg: { ...init.cfg, sport: 'soccer', format, ...opts } }, { do: 'startPeriod', kick: 'home', now: 0 })
const game = (s: State) => soc.replaySoccer(s.slog, s.cfg)
const goal = (side: Side, pts = 1): Action => ({ do: 'goal', side, pts, now: 0 })
const card = (c: soc.Card, num: string | null = '9', second = false): Action => ({ do: 'card', side: 'home', card: c, num, second, now: 0 })
const at = (ms: number): Action => ({ do: 'setClock', ms })
const next = (kick: Side = 'home'): Action => ({ do: 'startPeriod', kick, now: 0 })
const mercy = (s: State) => soc.soccerMercy(game(s), s.cfg, s.clock.left)

describe('halves', () => {
  it('uses the right length for each format', () => {
    expect(start('outdoor').clock.left).toBe(20 * MIN)
    expect(start('indoor').clock.left).toBe(18 * MIN)
    expect(start('3v3').clock.left).toBe(15 * MIN)
  })
  it('gives the 2nd half kickoff to the other team', () => {
    expect(game(play(start('outdoor'), at(0), next('home'))).kick).toBe('away')
  })
  it('will not start the 2nd half early', () => {
    expect(game(play(start('outdoor'), at(1000), next())).period).toBe(1)
  })
  it('only stops on whistles in the 1st half indoors', () => {
    const stops = (f: SoccerFormat) => soc.soccerStopTime(game(start(f)), start(f).cfg, MIN)
    expect(stops('indoor')).toBe(true)
    expect(stops('outdoor')).toBe(false)
    expect(stops('3v3')).toBe(false)
  })
  it('stops the clock on a late goal', () => {
    let s = play(start('outdoor'), at(0), next(), at(2 * MIN), { do: 'clock', on: true, now: 0 })
    s = play(s, { do: 'goal', side: 'home', pts: 1, now: 1000 })
    expect(s.clock.since).toBeNull()
  })
})

describe('mercy rule', () => {
  it('ends at 10 from halftime on', () => {
    const s = play(start('outdoor'), goal('home', 10))
    expect(mercy(s)).toBeNull()
    expect(mercy(play(s, at(0)))).not.toBeNull()
  })
  it('ends at 5 late, but 3v3 waits until 2 min', () => {
    const late = (f: SoccerFormat, ms: number) => mercy(play(start(f), goal('home', 5), at(0), next(), at(ms)))
    expect(late('outdoor', 5 * MIN)).not.toBeNull()
    expect(late('3v3', 5 * MIN)).toBeNull()
    expect(late('3v3', 2 * MIN)).not.toBeNull()
  })
  it('needs 14 late in co-rec', () => {
    const late = (n: number) => mercy(play(start('outdoor', { coRec: true }), goal('home', n), at(0), next(), at(MIN)))
    expect(late(13)).toBeNull()
    expect(late(14)).not.toBeNull()
  })
  it('ignores co-rec in 3v3', () => {
    expect(soc.isCoRec(start('3v3', { coRec: true }).cfg)).toBe(false)
  })
})

describe('cards', () => {
  it('sends a player off on the 2nd yellow', () => {
    const g = game(play(start('outdoor'), card('yellow'), card('yellow')))
    expect(g.home.cards).toEqual({ yellow: 1, red: 1, blue: 0 })
    expect(g.home.players['9'].out).toBe(true)
    expect(g.home.out).toBe(1)
  })
  it('keeps a blue card separate from ejections', () => {
    const g = game(play(start('indoor'), card('yellow'), card('blue', '9', true)))
    expect(g.home.cards.red).toBe(0)
    expect(g.home.out).toBe(1)
  })
})

describe('2-minute penalty (indoor)', () => {
  const pen = (s: State, now: number) => soc.penalties(game(s), s.cfg, s.pens, soc.played(game(s), s.cfg, leftMs(s.clock, now)))
  it('waits for the restart, then pauses with the clock', () => {
    let s = play(start('indoor'), card('yellow'))
    expect(pen(s, 0)[0].left).toBeNull()
    s = play(s, { do: 'clock', on: true, now: 0 }, { do: 'clock', on: false, now: 30_000 })
    expect(pen(s, 999_000)[0].left).toBe(90_000)
  })
  it('does not end on a goal', () => {
    const s = play(start('indoor'), card('yellow'), { do: 'startPen', now: 0 }, goal('away'))
    expect(pen(s, 0)[0].left).toBe(2 * MIN)
  })
  it('carries into the 2nd half', () => {
    const s = play(start('indoor'), at(30_000), card('yellow'), { do: 'startPen', now: 0 }, at(0), next())
    expect(pen(s, 0)[0].left).toBe(90_000)
  })
  it('is only used indoors', () => expect(pen(play(start('outdoor'), card('yellow')), 0)).toHaveLength(0))
})

describe('overtime', () => {
  const tied = (f: SoccerFormat) => play(start(f, { playoff: true }), at(0), next(), at(0))
  it('lets regular season games tie', () => {
    const s = play(start('outdoor'), at(0), next(), at(0))
    expect(soc.soccerNext(game(s), s.cfg)).toBe('end')
  })
  it('ends on the first goal', () => {
    const s = play(tied('outdoor'), next('away'), goal('away'), goal('home'))
    expect(game(s).golden).toBe('away')
    expect(game(s).home.score).toBe(0)
  })
  it('goes to a shootout in every format', () => {
    for (const f of ['outdoor', 'indoor', '3v3'] as const) {
      const s = play(tied(f), next(), at(0), next(), at(0))
      expect(soc.soccerNext(game(s), s.cfg)).toBe('shootout')
    }
  })
})

describe('shootout', () => {
  const win = (home: number[], away: number[], rounds = 5) => soc.shootoutWinner({ home, away }, rounds, false)
  it('ends once a team cannot catch up', () => {
    expect(win([1, 1, 1], [0, 0])).toBeNull()
    expect(win([1, 1, 1], [0, 0, 0])).toBe('home')
  })
  it('goes to sudden death when tied', () => {
    expect(win([1, 1, 1, 1, 1], [1, 1, 1, 1, 1])).toBeNull()
    expect(win([1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1])).toBeNull()
    expect(win([1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 0])).toBe('home')
  })
  it('gives each format the right number of kicks', () => {
    const rounds = (f: SoccerFormat, coRec = false) => soc.shootoutRounds(start(f, { coRec }).cfg)
    expect([rounds('outdoor'), rounds('3v3'), rounds('indoor')]).toEqual([5, 5, 4])
    expect([rounds('outdoor', true), rounds('indoor', true)]).toEqual([5, 5])
  })
  it('takes 4 kicks each indoors', () => expect(win([1, 1, 1, 1], [1, 1, 1, 0], 4)).toBe('home'))
})

describe('co-rec shootout', () => {
  const win = (home: number[], away: number[]) => soc.shootoutWinner({ home, away }, 5, true)
  const order = (who: soc.Gender): Action => ({ do: 'order', who, now: 0 })
  const kick = (made = true): Action => ({ do: 'kick', made, now: 0 })
  const begin = (f: SoccerFormat) =>
    play(start(f, { playoff: true, coRec: true }), at(0), next(), at(0), next(), at(0), next(), at(0), { do: 'startShootout', first: 'home', now: 0 })

  it('makes all 5 shoot, even in a blowout', () => {
    expect(win([3, 2, 3, 2], [0, 0, 0, 0])).toBeNull()
    expect(win([3, 2, 3, 2, 3], [0, 0, 0, 0])).toBeNull()
    expect(win([3, 2, 3, 2, 3], [0, 0, 0, 0, 0])).toBe('home')
  })
  it('goes to a 6th round only if tied', () => {
    expect(win([3, 2, 0, 0, 0], [2, 3, 0, 0, 0])).toBeNull()
    expect(win([3, 2, 0, 0, 0, 3], [2, 3, 0, 0, 0])).toBeNull()
    expect(win([3, 2, 0, 0, 0, 3], [2, 3, 0, 0, 0, 2])).toBe('home')
  })
  it('alternates from whoever each team starts with', () => {
    for (const f of ['outdoor', 'indoor'] as const) {
      const s = play(begin(f), order('woman'), kick(), order('man'), kick(), kick(), kick(), kick(), kick())
      expect(game(s).shootout!.kicks).toEqual({ home: [3, 2, 3], away: [2, 3, 2] })
    }
  })
  it('alternates after a miss too', () => {
    const s = play(begin('outdoor'), order('woman'), kick(false), order('woman'), kick(false), kick())
    expect(game(s).shootout!.kicks.home).toEqual([0, 2])
  })
  it('will not take a kick until the team picks who starts', () => {
    expect(game(play(begin('outdoor'), kick())).shootout!.kicks.home).toHaveLength(0)
  })
  it('can undo the pick', () => {
    const s = play(begin('outdoor'), order('woman'), { do: 'undo', now: 0 }, order('man'), kick())
    expect(game(s).shootout!.kicks.home).toEqual([2])
  })
})

describe('fixes', () => {
  it('puts the clock back when a new half is undone', () => {
    expect(play(start('outdoor'), at(0), next(), { do: 'undo', now: 0 }).clock.left).toBe(0)
  })
  it('removes a goal from the log', () => {
    const s = play(start('outdoor'), goal('home'), goal('away'))
    expect(game(play(s, { do: 'remove', id: s.slog[1].id })).home.score).toBe(0)
  })
})
