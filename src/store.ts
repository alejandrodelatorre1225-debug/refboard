import { afterBuzzer, periodMs, replay, type Cfg, type FoulKind, type Play, type Side } from './game'
import { GOAL_PTS, RULES, VB_RULES } from './rules'
import * as soc from './soccer'
import { nextFirst, replayMatch, type VPlay } from './volleyball'

// left = ms on the clock when it last stopped, since = when it started (null = stopped)
export type Clock = { left: number; since: number | null }

export type State = {
  phase: 'setup' | 'live' | 'final'
  gameId: number // the time it started, so past games can tell them apart
  endedAt: number
  cfg: Cfg
  log: Play[] // basketball plays
  vlog: VPlay[] // volleyball plays
  slog: soc.SPlay[] // soccer plays
  pens: Record<number, number> // soccer: card id -> game time its penalty started
  acked: number[] // soccer: penalties the ref already cleared
  swapped: boolean // volleyball: ref flipped the sides by hand
  nextId: number
  clock: Clock
  rest: { label: string; endsAt: number } | null // timeout or halftime countdown
}

export type Action =
  | { do: 'start'; cfg: Cfg; now?: number }
  | { do: 'clock'; on: boolean; now: number }
  | { do: 'buzzer'; now: number }
  | { do: 'setClock'; ms: number }
  | { do: 'score'; side: Side; pts: number; now: number }
  | { do: 'foul'; side: Side; kind: FoulKind; num: string | null; now: number }
  | { do: 'timeout'; side: Side; now: number }
  | { do: 'nextPeriod'; now: number }
  | { do: 'startSet'; first: Side }
  | { do: 'point'; side: Side; now: number }
  | { do: 'swap' }
  | { do: 'startPeriod'; kick: Side; now: number }
  | { do: 'goal'; side: Side; pts: number; now: number }
  | { do: 'card'; side: Side; card: soc.Card; num: string | null; second: boolean; now: number }
  | { do: 'startPen'; now: number }
  | { do: 'ackPen'; id: number }
  | { do: 'startShootout'; first: Side; now: number }
  | { do: 'order'; who: soc.Gender; now: number }
  | { do: 'kick'; made: boolean; now: number }
  | { do: 'undo'; now: number }
  | { do: 'remove'; id: number }
  | { do: 'endRest' }
  | { do: 'end'; now: number }
  | { do: 'reopen' }
  | { do: 'newGame' }

export const init: State = {
  phase: 'setup',
  gameId: 0,
  endedAt: 0,
  cfg: {
    sport: 'basketball',
    format: 'outdoor',
    names: { home: 'Blue', away: 'Orange' },
    clrs: { home: 'blue', away: 'orange' },
    playoff: false,
    coRec: false,
  },
  log: [],
  vlog: [],
  slog: [],
  pens: {},
  acked: [],
  swapped: false,
  nextId: 1,
  clock: { left: RULES.halfMs, since: null },
  rest: null,
}

// time left right now. Uses real time, so a locked phone or a refresh can't drift it
export const leftMs = (c: Clock, now: number) => Math.max(0, c.since === null ? c.left : c.left - (now - c.since))

const stop = (c: Clock, now: number): Clock => ({ left: leftMs(c, now), since: null })

type NewPlay = Play extends infer P ? (P extends Play ? Omit<P, 'id' | 'at'> : never) : never

const add = (s: State, play: NewPlay, now: number): State => ({
  ...s,
  log: [...s.log, { ...play, id: s.nextId, at: leftMs(s.clock, now) } as Play],
  nextId: s.nextId + 1,
})

type NewVPlay = VPlay extends infer P ? (P extends VPlay ? Omit<P, 'id'> : never) : never

const addV = (s: State, play: NewVPlay): State => ({
  ...s,
  vlog: [...s.vlog, { ...play, id: s.nextId } as VPlay],
  nextId: s.nextId + 1,
})

// volleyball actions. Returns null for anything both sports share
function reduceVolleyball(s: State, a: Action): State | null {
  const m = replayMatch(s.vlog, s.cfg)
  const playing = m.sets.length > 0 && !m.setWinner

  switch (a.do) {
    case 'startSet': {
      if (playing || m.winner) return s
      const next = nextFirst(m)
      return { ...addV(s, { type: 'set', first: next === 'toss' ? a.first : next }), rest: null }
    }

    case 'point': {
      if (!playing) return s
      const next = { ...addV(s, { type: 'point', side: a.side }), rest: null }
      const after = replayMatch(next.vlog, s.cfg)
      if (!after.setWinner || after.winner) return next
      return { ...next, rest: { label: 'Set break', endsAt: a.now + VB_RULES.setBreakMs } }
    }

    case 'timeout':
      if (!playing || m.timeouts[a.side] <= 0) return s
      return {
        ...addV(s, { type: 'timeout', side: a.side }),
        rest: { label: `${s.cfg.names[a.side]} timeout`, endsAt: a.now + VB_RULES.timeoutMs },
      }

    case 'swap':
      return { ...s, swapped: !s.swapped }

    case 'undo':
      return { ...s, vlog: s.vlog.slice(0, -1), rest: null }

    // only the current set, since old sets are already decided
    case 'remove': {
      const start = s.vlog.findLastIndex((p) => p.type === 'set')
      return { ...s, vlog: s.vlog.filter((p, i) => p.id !== a.id || i <= start) }
    }
  }
  return null
}

type NewSPlay = soc.SPlay extends infer P ? (P extends soc.SPlay ? Omit<P, 'id' | 'at'> : never) : never

const addS = (s: State, play: NewSPlay, now: number): State => ({
  ...s,
  slog: [...s.slog, { ...play, id: s.nextId, at: leftMs(s.clock, now) } as soc.SPlay],
  nextId: s.nextId + 1,
})

// goals can't come out once a tie has sent the game to OT
export const canRemoveSoccer = (p: soc.SPlay, period: number) => p.type === 'card' || (p.type === 'goal' && period <= 2)

// start the 2 minutes for any yellow card still waiting
function startPens(s: State, g: soc.Soccer, now: number): State {
  const time = soc.played(g, s.cfg, leftMs(s.clock, now))
  const pens = { ...s.pens }
  for (const p of soc.penalties(g, s.cfg, s.pens, time)) if (p.left === null) pens[p.id] = time
  return { ...s, pens }
}

// soccer actions. Returns null for anything the sports share
function reduceSoccer(s: State, a: Action): State | null {
  const g = soc.replaySoccer(s.slog, s.cfg)
  const live = g.period > 0 && !g.golden && !g.shootout

  switch (a.do) {
    case 'startPeriod': {
      const next = soc.soccerNext(g, s.cfg)
      const ready = g.period === 0 || (live && leftMs(s.clock, a.now) <= 0 && next !== 'end' && next !== 'shootout')
      if (!ready) return s
      const kick = soc.nextKick(g)
      return {
        ...addS(s, { type: 'period', kick: kick === 'toss' ? a.kick : kick }, a.now),
        clock: { left: soc.soccerPeriodMs(s.cfg, g.period + 1), since: null },
        rest: null,
      }
    }

    // play is back on, so waiting penalties start too
    case 'clock': {
      if (!a.on) return null
      if (!live || s.clock.since !== null || s.clock.left <= 0) return s
      return { ...startPens(s, g, a.now), clock: { ...s.clock, since: a.now }, rest: null }
    }

    case 'buzzer': {
      const ms = soc.soccerRules(s.cfg).halftimeMs
      return {
        ...s,
        clock: { left: 0, since: null },
        rest: g.period === 1 ? { label: 'Halftime', endsAt: a.now + ms } : null, // no break before OT
      }
    }

    case 'setClock': {
      const max = soc.soccerPeriodMs(s.cfg, g.period)
      return { ...s, clock: { left: Math.min(max, Math.max(0, a.ms)), since: null } }
    }

    case 'goal': {
      if (!live) return s
      const next = addS(s, { type: 'goal', side: a.side, pts: a.pts }, a.now)
      // stop for a late whistle, or because the first OT goal wins
      const halt = g.period > 2 || soc.soccerStopTime(g, s.cfg, leftMs(s.clock, a.now))
      return halt ? { ...next, clock: stop(s.clock, a.now) } : next
    }

    case 'card': {
      if (g.period === 0) return s
      // a 2nd yellow always sends the player off
      const again = a.card === 'yellow' && a.num !== null && g[a.side].players[a.num]?.yellow
      const card = again ? 'red' : a.card
      const next = addS(s, { type: 'card', side: a.side, card, num: a.num, second: again || a.second }, a.now)
      return next
    }

    case 'startPen':
      return startPens(s, g, a.now)

    case 'ackPen':
      return { ...s, acked: [...s.acked, a.id] }

    case 'startShootout':
      if (!live || leftMs(s.clock, a.now) > 0 || soc.soccerNext(g, s.cfg) !== 'shootout') return s
      return addS(s, { type: 'shootout', first: a.first }, a.now)

    // co-rec: the team that is up picks a man or woman to start
    case 'order': {
      const so = g.shootout
      if (!so || so.winner || !soc.isCoRec(s.cfg) || so.starts[so.up]) return s
      return addS(s, { type: 'order', side: so.up, who: a.who }, a.now)
    }

    case 'kick': {
      const so = g.shootout
      if (!so || so.winner) return s
      const who = soc.shooter(so, so.up)
      if (soc.isCoRec(s.cfg) && !who) return s // has to pick who starts first
      const worth = who ? GOAL_PTS[who] : 1
      return addS(s, { type: 'kick', pts: a.made ? worth : 0 }, a.now)
    }

    // same as basketball: the clock only moves back if a period started
    case 'undo': {
      const last = s.slog.at(-1)
      if (!last) return s
      const slog = s.slog.slice(0, -1)
      if (last.type !== 'period') return { ...s, slog }
      return { ...s, slog, clock: { left: slog.length ? last.at : soc.soccerRules(s.cfg).halfMs, since: null } }
    }

    case 'remove':
      return { ...s, slog: s.slog.filter((p) => p.id !== a.id || !canRemoveSoccer(p, g.period)) }
  }
  return null
}

export function reduce(s: State, a: Action): State {
  if (s.cfg.sport === 'volleyball') {
    const next = reduceVolleyball(s, a)
    if (next) return next
  }

  if (s.cfg.sport === 'soccer' && a.do !== 'start') {
    const next = reduceSoccer(s, a)
    if (next) return next
  }

  switch (a.do) {
    case 'start': {
      const left = a.cfg.sport === 'soccer' ? soc.soccerRules(a.cfg).halfMs : RULES.halfMs
      return { ...init, phase: 'live', gameId: a.now ?? 0, cfg: a.cfg, clock: { left, since: null } }
    }

    case 'clock':
      if (!a.on) return { ...s, clock: stop(s.clock, a.now) }
      if (s.clock.since !== null || s.clock.left <= 0) return s
      return { ...s, clock: { ...s.clock, since: a.now }, rest: null }

    // time ran out: stop, then start the break timer if one is due
    case 'buzzer': {
      const next = afterBuzzer(replay(s.log, s.cfg), s.cfg.playoff)
      const rest =
        next === 'half'
          ? { label: 'Halftime', endsAt: a.now + RULES.halftimeMs }
          : next === 'ot'
            ? { label: 'Break before overtime', endsAt: a.now + RULES.otBreakMs }
            : null
      return { ...s, clock: { left: 0, since: null }, rest }
    }

    case 'setClock': {
      const max = periodMs(replay(s.log, s.cfg).period)
      return { ...s, clock: { left: Math.min(max, Math.max(0, a.ms)), since: null } }
    }

    case 'score':
      return add(s, { type: 'score', side: a.side, pts: a.pts }, a.now)

    case 'foul':
      return add(s, { type: 'foul', side: a.side, kind: a.kind, num: a.num }, a.now)

    case 'timeout': {
      const g = replay(s.log, s.cfg)
      if (g[a.side].timeouts <= 0) return s
      const ms = g.period > 2 ? RULES.otTimeoutMs : RULES.timeoutMs
      return {
        ...add(s, { type: 'timeout', side: a.side }, a.now),
        clock: stop(s.clock, a.now),
        rest: { label: `${s.cfg.names[a.side]} timeout`, endsAt: a.now + ms },
      }
    }

    case 'nextPeriod': {
      if (leftMs(s.clock, a.now) > 0) return s
      const next = add(s, { type: 'period' }, a.now)
      return { ...next, clock: { left: periodMs(replay(next.log, s.cfg).period), since: null }, rest: null }
    }

    // drop the last play. The clock only moves back if that play started a new period
    case 'undo': {
      const last = s.log.at(-1)
      if (!last) return s
      return {
        ...s,
        log: s.log.slice(0, -1),
        clock: last.type === 'period' ? { left: last.at, since: null } : s.clock,
        rest: last.type === 'timeout' ? null : s.rest,
      }
    }

    case 'remove':
      return { ...s, log: s.log.filter((p) => p.id !== a.id || p.type === 'period') }

    case 'endRest':
      return { ...s, rest: null }

    case 'end':
      return { ...s, phase: 'final', endedAt: a.now, clock: stop(s.clock, a.now), rest: null }

    case 'reopen':
      return { ...s, phase: 'live' }

    // keep the last setup, since refs often work back-to-back games
    case 'newGame':
      return { ...init, cfg: s.cfg }
  }
  return s
}

// save to the phone, so a refresh or dead battery doesn't lose the game
const KEY = 'refboard.v1'

// fill in anything an older version didn't save
export const fillIn = (old: Partial<State>): State => ({ ...init, ...old, cfg: { ...init.cfg, ...old.cfg } })

export function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return init
    const s = fillIn(JSON.parse(raw))
    // a game from before past games existed still needs an id
    const now = Date.now()
    return s.phase === 'setup' || s.gameId ? s : { ...s, gameId: now, endedAt: s.endedAt || now }
  } catch {
    return init
  }
}

export function save(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // storage is full or blocked. The game still works, it just won't survive a refresh
  }
}
