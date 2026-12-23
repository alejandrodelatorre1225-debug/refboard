import { RULES, type SoccerFormat } from './rules'

export type Side = 'home' | 'away'
export type FoulKind = 'common' | 'shooting' | 'offensive' | 'technical' | 'flagrant'

export type Sport = 'basketball' | 'volleyball' | 'soccer'

export type Cfg = {
  sport: Sport
  format: SoccerFormat // soccer only
  names: Record<Side, string>
  clrs: Record<Side, string>
  playoff: boolean
  coRec: boolean
}

// every tap is saved as one play, with the clock time it happened
type Stamp = { id: number; at: number }
export type Play = Stamp &
  (
    | { type: 'score'; side: Side; pts: number }
    | { type: 'foul'; side: Side; kind: FoulKind; num: string | null }
    | { type: 'timeout'; side: Side }
    | { type: 'period' }
  )

export type Player = { fouls: number; techs: number; out: boolean }
export type TeamState = {
  score: number
  fouls: number
  timeouts: number
  players: Record<string, Player>
}
export type Game = {
  period: number // 1 and 2 are halves, 3+ is OT
  home: TeamState
  away: TeamState
  notes: Record<number, string> // play id -> what to call
}

export const other = (s: Side): Side => (s === 'home' ? 'away' : 'home')

export const periodName = (p: number) =>
  p === 1 ? 'First half' : p === 2 ? 'Second half' : p === 3 ? 'Overtime' : `Overtime ${p - 2}`

export const periodMs = (p: number) => (p <= 2 ? RULES.halfMs : RULES.otMs)

const newTeam = (): TeamState => ({ score: 0, fouls: 0, timeouts: RULES.timeouts, players: {} })

// what the next common foul gives the other team
export function shotsFor(teamFouls: number): 'none' | '1-and-1' | '2 shots' {
  if (teamFouls >= RULES.doubleBonus) return '2 shots'
  if (teamFouls >= RULES.bonus) return '1-and-1'
  return 'none'
}

function foulNote(team: TeamState, name: string, opp: string, kind: FoulKind, num: string | null) {
  // what happens next
  let call = `${opp} ball, no shots`
  if (kind === 'shooting') call = `${opp} shoots`
  if (kind === 'technical' || kind === 'flagrant') call = `${opp} shoots 2 and gets the ball`
  if (kind === 'common') {
    const shots = shotsFor(team.fouls)
    if (shots !== 'none') call = `${opp} shoots ${shots === '2 shots' ? '2' : shots}`
  }

  // is the player done?
  const p = num !== null ? team.players[num] : null
  let status = ''
  if (kind === 'flagrant') status = num !== null ? `. #${num} is ejected` : '. Player is ejected'
  else if (p && p.techs >= RULES.techOut) status = `. #${num} is ejected`
  else if (p && p.fouls >= RULES.foulOut) status = `. #${num} has fouled out`

  const who = num !== null ? `${name} #${num}` : name
  return `${who} ${kind} foul: ${call}${status}`
}

// replay all plays to get the game state, so undo is just "drop the last play"
export function replay(log: Play[], cfg: Cfg): Game {
  const g: Game = { period: 1, home: newTeam(), away: newTeam(), notes: {} }

  for (const play of log) {
    if (play.type === 'period') {
      g.period++
      for (const s of ['home', 'away'] as const) {
        // OT keeps 2nd half fouls but resets timeouts
        if (g.period === 2) g[s].fouls = 0
        else g[s].timeouts = RULES.otTimeouts
      }
      g.notes[play.id] = `${periodName(g.period)} starts`
      continue
    }

    const team = g[play.side]
    const name = cfg.names[play.side]

    if (play.type === 'score') {
      team.score += play.pts
      g.notes[play.id] = `${name} +${play.pts}`
    } else if (play.type === 'timeout') {
      team.timeouts--
      g.notes[play.id] = `${name} timeout, ${team.timeouts} left`
    } else {
      team.fouls++
      if (play.num !== null) {
        const p = (team.players[play.num] ??= { fouls: 0, techs: 0, out: false })
        p.fouls++
        if (play.kind === 'technical') p.techs++
        p.out ||= p.fouls >= RULES.foulOut || p.techs >= RULES.techOut || play.kind === 'flagrant'
      }
      g.notes[play.id] = foulNote(team, name, cfg.names[other(play.side)], play.kind, play.num)
    }
  }
  return g
}

// late in a period, the clock stops on every whistle
export function inStopWindow(period: number, leftMs: number) {
  return leftMs <= (period === 1 ? RULES.stopH1Ms : RULES.stopH2Ms)
}

// returns the reason, or null if play goes on
export function mercy(g: Game, leftMs: number): string | null {
  const lead = Math.abs(g.home.score - g.away.score)
  const atHalf = g.period === 1 && leftMs <= 0
  if ((g.period === 2 || atHalf) && lead >= RULES.mercyLead) return `Mercy rule: ${lead}-point lead`
  if (g.period === 2 && leftMs <= RULES.mercyLateMs && lead >= RULES.mercyLateLead)
    return `Mercy rule: ${lead} up inside 2 minutes`
  return null
}

// what comes after the buzzer
export function afterBuzzer(g: Game, playoff: boolean): 'half' | 'ot' | 'end' {
  if (g.period === 1) return 'half'
  return playoff && g.home.score === g.away.score ? 'ot' : 'end'
}

// 12:05 normally, 9.4 in the last minute
export function fmtClock(ms: number) {
  if (ms <= 0) return '0:00'
  if (ms < 60_000) return (Math.floor(ms / 100) / 10).toFixed(1)
  const sec = Math.ceil(ms / 1000)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

export function summary(g: Game, cfg: Cfg) {
  const { home, away } = cfg.names
  return `Final: ${home} ${g.home.score}, ${away} ${g.away.score}${g.period > 2 ? ' (OT)' : ''}`
}
