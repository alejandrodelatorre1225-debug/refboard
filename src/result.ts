import { replay, summary, type Side } from './game'
import { cardSummary, replaySoccer, soccerSummary, soccerWinner, total } from './soccer'
import type { State } from './store'
import { matchSummary, replayMatch } from './volleyball'

export type Result = {
  score: Record<Side, number>
  extra: Record<Side, string> // set scores or shootout total
  winner: Side | null
  cards: string // soccer only
  text: string // one line to share
}

// the final numbers for any sport, all in one shape
export function getResult(s: State): Result {
  const none = { home: '', away: '' }

  if (s.cfg.sport === 'volleyball') {
    const m = replayMatch(s.vlog, s.cfg)
    const sets = (side: Side) => m.sets.map((set) => set[side]).join('  ')
    return { score: m.wins, extra: { home: sets('home'), away: sets('away') }, winner: m.winner, cards: '', text: matchSummary(m, s.cfg) }
  }

  if (s.cfg.sport === 'soccer') {
    const g = replaySoccer(s.slog, s.cfg)
    const so = g.shootout
    return {
      score: { home: g.home.score, away: g.away.score },
      extra: so ? { home: `Shootout ${total(so.kicks.home)}`, away: `Shootout ${total(so.kicks.away)}` } : none,
      winner: soccerWinner(g),
      cards: cardSummary(g, s.cfg),
      text: soccerSummary(g, s.cfg),
    }
  }

  const g = replay(s.log, s.cfg)
  const score = { home: g.home.score, away: g.away.score }
  const winner = score.home === score.away ? null : score.home > score.away ? 'home' : 'away'
  return { score, extra: none, winner, cards: '', text: summary(g, s.cfg) }
}

export function sportName(s: State) {
  const { sport, format } = s.cfg
  if (sport === 'soccer') return format === '3v3' ? '3v3 soccer' : `${format === 'indoor' ? 'Indoor' : 'Outdoor'} soccer`
  return sport === 'volleyball' ? 'Volleyball' : 'Basketball'
}

// did anything happen? Skips games that were started by accident
export const hasPlays = (s: State) =>
  s.log.some((p) => p.type !== 'period') || s.vlog.some((p) => p.type !== 'set') || s.slog.some((p) => p.type === 'goal' || p.type === 'card')
