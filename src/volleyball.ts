import { other, type Cfg, type Side } from './game'
import { VB_RULES as R } from './rules'

export type VPlay = { id: number } & (
  | { type: 'set'; first: Side } // a set starts, first = who serves first
  | { type: 'point'; side: Side }
  | { type: 'timeout'; side: Side }
)

export type SetScore = { home: number; away: number; first: Side }
export type Match = {
  sets: SetScore[] // the last one is the current set
  wins: Record<Side, number>
  timeouts: Record<Side, number>
  serving: Side | null
  setWinner: Side | null // current set
  winner: Side | null // whole match
  notes: Record<number, { score: string; text: string }>
}

const LAST_SET = R.setsToWin * 2 - 1

// points needed and the cap for a set
export const setGoal = (setNo: number) =>
  setNo === LAST_SET ? { target: R.lastTarget, cap: R.lastCap } : { target: R.target, cap: R.cap }

// win by 2 after the target, or just reach the cap
export function whoWonSet(set: { home: number; away: number }, setNo: number): Side | null {
  const { target, cap } = setGoal(setNo)
  const lead: Side = set.home > set.away ? 'home' : 'away'
  const hi = set[lead]
  const gap = hi - set[other(lead)]
  return gap > 0 && (hi >= cap || (hi >= target && gap >= 2)) ? lead : null
}

// replay all plays to get the match state
export function replayMatch(log: VPlay[], cfg: Cfg): Match {
  const m: Match = {
    sets: [],
    wins: { home: 0, away: 0 },
    timeouts: { home: R.timeouts, away: R.timeouts },
    serving: null,
    setWinner: null,
    winner: null,
    notes: {},
  }

  for (const play of log) {
    let text = ''

    if (play.type === 'set') {
      m.sets.push({ home: 0, away: 0, first: play.first })
      m.serving = play.first
      m.setWinner = null
      text = `Set ${m.sets.length}: ${cfg.names[play.first]} serves first`
    } else if (play.type === 'timeout') {
      m.timeouts[play.side]--
      text = `${cfg.names[play.side]} timeout, ${m.timeouts[play.side]} left`
    } else {
      // rally scoring: whoever wins the rally gets the point and the serve
      const set = m.sets.at(-1)!
      const sideOut = m.serving !== play.side
      set[play.side]++
      m.serving = play.side
      text = `${cfg.names[play.side]} point${sideOut ? ', side out' : ''}`

      m.setWinner = whoWonSet(set, m.sets.length)
      if (m.setWinner) {
        m.wins[play.side]++
        if (m.wins[play.side] === R.setsToWin) m.winner = play.side
        text = `${cfg.names[play.side]} wins set ${m.sets.length}`
      }
    }

    const now = m.sets.at(-1)!
    m.notes[play.id] = { score: `${now.home}-${now.away}`, text }
  }
  return m
}

// "Set point" or "Match point" if this team wins on the next rally
export function pointAlert(m: Match, side: Side): string | null {
  const set = m.sets.at(-1)
  if (!set || m.setWinner) return null
  if (whoWonSet({ ...set, [side]: set[side] + 1 }, m.sets.length) !== side) return null
  return m.wins[side] === R.setsToWin - 1 ? 'Match point' : 'Set point'
}

// who serves first next: a team, or a coin toss for set 1 and set 3
export function nextFirst(m: Match): Side | 'toss' {
  const next = m.sets.length + 1
  return next === 1 || next === LAST_SET ? 'toss' : other(m.sets.at(-1)!.first)
}

// teams switch sides after set 1
export const sidesSwitched = (m: Match) => m.sets.length >= 2

export function matchSummary(m: Match, cfg: Cfg) {
  const { home, away } = cfg.names
  const w = m.winner
  // list the winner's points first, so 25-20 always reads right
  const flip = w === 'away'
  const scores = m.sets.map((s) => (flip ? `${s.away}-${s.home}` : `${s.home}-${s.away}`)).join(', ')
  const top = w
    ? `Final: ${cfg.names[w]} beat ${cfg.names[other(w)]} ${m.wins[w]}-${m.wins[other(w)]}`
    : `Ended early: ${home} ${m.wins.home}, ${away} ${m.wins.away} in sets`
  return scores ? `${top} (${scores})` : top
}
