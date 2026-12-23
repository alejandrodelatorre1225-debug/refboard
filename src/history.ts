import { getResult, hasPlays, sportName } from './result'
import { fillIn, type State } from './store'

// finished games, newest first. Each one keeps its full play log
const KEY = 'refboard.history.v1'
const MAX = 200 // keeps us well under the phone's storage limit

export function loadHistory(): State[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(raw) ? raw.map(fillIn) : []
  } catch {
    return []
  }
}

// returns false if the phone wouldn't save it
export function saveHistory(games: State[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(games))
    return true
  } catch {
    return false
  }
}

// add a game, or replace it if the ref went back and changed something
export function addGame(games: State[], s: State): State[] {
  if (!hasPlays(s)) return games
  return [s, ...games.filter((g) => g.gameId !== s.gameId)].sort((a, b) => b.endedAt - a.endedAt).slice(0, MAX)
}

export const removeGame = (games: State[], gameId: number) => games.filter((g) => g.gameId !== gameId)

// group games by the day they ended
export function byDay(games: State[]): { day: string; games: State[] }[] {
  const days: { day: string; games: State[] }[] = []
  for (const g of games) {
    const date = new Date(g.endedAt)
    const thisYear = date.getFullYear() === new Date().getFullYear()
    const day = date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: thisYear ? undefined : 'numeric' })
    const last = days.at(-1)
    if (last?.day === day) last.games.push(g)
    else days.push({ day, games: [g] })
  }
  return days
}

export const timeOf = (s: State) => new Date(s.endedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

// a whole day as text, in the order the games were played
export function dayText(day: string, games: State[]) {
  const lines = [...games].reverse().map((g) => `${timeOf(g)} ${sportName(g)}. ${getResult(g).text}`)
  return [day, ...lines].join('\n')
}
