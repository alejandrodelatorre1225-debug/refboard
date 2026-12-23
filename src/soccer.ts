import { other, type Cfg, type Side } from './game'
import { SOCCER, SOCCER_OT_MS } from './rules'

export type Card = 'yellow' | 'red' | 'blue'
export type Gender = 'man' | 'woman'

export type SPlay = { id: number; at: number } & (
  | { type: 'period'; kick: Side } // a period starts, kick = who kicks off
  | { type: 'goal'; side: Side; pts: number }
  | { type: 'card'; side: Side; card: Card; num: string | null; second: boolean } // second = from a 2nd yellow
  | { type: 'shootout'; first: Side }
  | { type: 'order'; side: Side; who: Gender } // co-rec shootout: who this team starts with
  | { type: 'kick'; pts: number } // shootout kick, 0 = miss
)

export type SPlayer = { yellow: boolean; out: boolean }
export type SoccerTeam = {
  score: number
  cards: Record<Card, number>
  out: number // players sent off, so the team plays short
  players: Record<string, SPlayer>
}
export type Shootout = {
  kicks: Record<Side, number[]>
  starts: Record<Side, Gender | null> // co-rec only
  up: Side // who shoots next
  winner: Side | null
}
export type Soccer = {
  period: number // 0 = not started, 1-2 halves, 3-4 OT
  kick: Side | null // who kicked off this period
  home: SoccerTeam
  away: SoccerTeam
  golden: Side | null // scored in OT, so they win
  shootout: Shootout | null
  yellows: { id: number; side: Side; num: string | null }[] // for timed penalties
  notes: Record<number, string>
}

const NAMES = ['Kickoff', 'First half', 'Second half', 'First overtime', 'Second overtime']
export const soccerPeriodName = (g: Soccer) => (g.shootout ? 'Shootout' : NAMES[g.period])

export const soccerRules = (cfg: Cfg) => SOCCER[cfg.format]
export const isCoRec = (cfg: Cfg) => cfg.coRec && soccerRules(cfg).coRec !== null
export const shootoutRounds = (cfg: Cfg) => (isCoRec(cfg) ? soccerRules(cfg).coRec!.shootoutKicks : soccerRules(cfg).shootoutKicks)
export const soccerPeriodMs = (cfg: Cfg, period: number) => (period <= 2 ? soccerRules(cfg).halfMs : SOCCER_OT_MS)

const newTeam = (): SoccerTeam => ({ score: 0, cards: { yellow: 0, red: 0, blue: 0 }, out: 0, players: {} })
export const total = (kicks: number[]) => kicks.reduce((a, b) => a + b, 0)

// co-rec: who is up for this team. Genders alternate from whoever they started with
export function shooter(so: Shootout, side: Side): Gender | null {
  const start = so.starts[side]
  if (!start || so.kicks[side].length % 2 === 0) return start
  return start === 'man' ? 'woman' : 'man'
}

// has anyone won the shootout yet?
export function shootoutWinner(kicks: Record<Side, number[]>, rounds: number, coRec: boolean): Side | null {
  const { home, away } = kicks

  // co-rec: everyone in the first rounds shoots, then the higher total wins. Tied = one more round
  if (coRec) {
    if (home.length !== away.length || home.length < rounds || total(home) === total(away)) return null
    return total(home) > total(away) ? 'home' : 'away'
  }

  // first rounds: over once a team can't catch up
  if (home.length <= rounds && away.length <= rounds) {
    const max = (k: number[]) => total(k) + rounds - k.length
    if (total(home) > max(away)) return 'home'
    if (total(away) > max(home)) return 'away'
    return null
  }

  // sudden death: same number of kicks, one scored and one missed
  if (home.length !== away.length) return null
  const h = home.at(-1)! > 0
  const a = away.at(-1)! > 0
  return h === a ? null : h ? 'home' : 'away'
}

function cardNote(cfg: Cfg, name: string, p: { card: Card; num: string | null; second: boolean }) {
  const who = p.num !== null ? `${name} #${p.num}` : name
  if (p.card === 'yellow') {
    const what = soccerRules(cfg).yellowMs ? '2 minutes, team plays short' : 'must leave, can return at the next sub'
    return `${who} yellow card: ${what}`
  }
  return `${who} ${p.card} card${p.second ? ' (2nd yellow)' : ''}: out, team plays short`
}

// replay all plays to get the game state
export function replaySoccer(log: SPlay[], cfg: Cfg): Soccer {
  const g: Soccer = {
    period: 0, kick: null, home: newTeam(), away: newTeam(),
    golden: null, shootout: null, yellows: [], notes: {},
  }

  for (const p of log) {
    let note = ''

    if (p.type === 'period') {
      g.period++
      g.kick = p.kick
      note = `${NAMES[g.period]}: ${cfg.names[p.kick]} kicks off`
    } else if (p.type === 'goal') {
      g[p.side].score += p.pts
      if (g.period > 2) g.golden = p.side
      const worth = p.pts > 1 ? ` (+${p.pts})` : ''
      note = `${cfg.names[p.side]} goal${worth}. ${g.golden ? 'Game over' : `${cfg.names[other(p.side)]} kicks off`}`
    } else if (p.type === 'card') {
      const t = g[p.side]
      t.cards[p.card]++
      if (p.card === 'yellow') g.yellows.push({ id: p.id, side: p.side, num: p.num })
      else t.out++
      if (p.num !== null) {
        const player = (t.players[p.num] ??= { yellow: false, out: false })
        if (p.card === 'yellow') player.yellow = true
        else player.out = true
      }
      note = cardNote(cfg, cfg.names[p.side], p)
    } else if (p.type === 'shootout') {
      g.shootout = { kicks: { home: [], away: [] }, starts: { home: null, away: null }, up: p.first, winner: null }
      note = `Shootout: ${cfg.names[p.first]} shoots first`
    } else if (p.type === 'order') {
      g.shootout!.starts[p.side] = p.who
      note = `${cfg.names[p.side]} starts with a ${p.who}`
    } else {
      const so = g.shootout!
      const who = shooter(so, so.up)
      note = `${cfg.names[so.up]}${who ? ` ${who}` : ''} ${p.pts > 0 ? 'scores' : 'misses'}${p.pts > 1 ? ` (+${p.pts})` : ''}`
      so.kicks[so.up].push(p.pts)
      so.up = other(so.up)
      so.winner = shootoutWinner(so.kicks, shootoutRounds(cfg), isCoRec(cfg))
    }
    g.notes[p.id] = note
  }
  return g
}

// the clock stops on every whistle late in a half
export function soccerStopTime(g: Soccer, cfg: Cfg, leftMs: number) {
  const r = soccerRules(cfg)
  const ms = g.period === 1 ? r.stopH1Ms : g.period === 2 ? r.stopH2Ms : 0
  return leftMs > 0 && leftMs <= ms
}

export function soccerMercy(g: Soccer, cfg: Cfg, leftMs: number): string | null {
  const r = soccerRules(cfg)
  const { lead, lateLead } = isCoRec(cfg) ? r.coRec!.mercy : r.mercy
  const gap = Math.abs(g.home.score - g.away.score)
  const atHalf = g.period === 1 && leftMs <= 0
  if ((g.period === 2 || atHalf) && gap >= lead) return `Mercy rule: up by ${gap}`
  if (g.period === 2 && leftMs <= r.mercy.lateMs && gap >= lateLead)
    return `Mercy rule: up ${gap} in the last ${r.mercy.lateMs / 60_000} min`
  return null
}

// what comes after the clock hits zero
export function soccerNext(g: Soccer, cfg: Cfg): 'half' | 'ot' | 'ot2' | 'shootout' | 'end' {
  if (g.period <= 1) return 'half'
  if (g.home.score !== g.away.score || !cfg.playoff) return 'end'
  if (g.period === 2) return 'ot'
  if (g.period === 3) return 'ot2'
  return 'shootout'
}

// who kicks off next: a toss to start the game and OT, otherwise the other team
export const nextKick = (g: Soccer): Side | 'toss' => (g.period === 0 || g.period === 2 ? 'toss' : other(g.kick!))

// game time played so far. Timed penalties use this, so they pause with the clock and carry past halftime
export function played(g: Soccer, cfg: Cfg, leftMs: number) {
  let ms = 0
  for (let p = 1; p < g.period; p++) ms += soccerPeriodMs(cfg, p)
  return g.period ? ms + soccerPeriodMs(cfg, g.period) - leftMs : 0
}

export type Penalty = { id: number; side: Side; num: string | null; left: number | null } // null = not started

// starts = card id -> game time when the ball was put back in play
export function penalties(g: Soccer, cfg: Cfg, starts: Record<number, number>, now: number): Penalty[] {
  const len = soccerRules(cfg).yellowMs
  if (!len) return []
  return g.yellows
    .filter((y) => y.num === null || !g[y.side].players[y.num].out) // sent off, so no return
    .map((y) => ({ ...y, left: y.id in starts ? Math.max(0, len - (now - starts[y.id])) : null }))
}

export function soccerWinner(g: Soccer): Side | null {
  if (g.shootout) return g.shootout.winner
  if (g.home.score === g.away.score) return null
  return g.home.score > g.away.score ? 'home' : 'away'
}

const cardText = (t: SoccerTeam) =>
  (['yellow', 'blue', 'red'] as const).filter((c) => t.cards[c]).map((c) => `${t.cards[c]} ${c}`).join(', ') || 'none'

export function cardSummary(g: Soccer, cfg: Cfg) {
  return `Cards: ${cfg.names.home} ${cardText(g.home)}; ${cfg.names.away} ${cardText(g.away)}`
}

export function soccerSummary(g: Soccer, cfg: Cfg) {
  const { home, away } = cfg.names
  let score = `Final: ${home} ${g.home.score}, ${away} ${g.away.score}`
  if (g.shootout) {
    const { kicks, winner } = g.shootout
    score += `, shootout ${total(kicks.home)}-${total(kicks.away)}`
    if (winner) score += `, ${cfg.names[winner]} wins`
  } else if (g.period > 2) score += ' (OT)'
  return `${score}. ${cardSummary(g, cfg)}`
}
