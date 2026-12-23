// UF RecSports 5v5 basketball rules. Change a number here and the whole app follows.
const MIN = 60_000

export const RULES = {
  halfMs: 20 * MIN,
  otMs: 3 * MIN,
  halftimeMs: 3 * MIN,
  otBreakMs: 1 * MIN,

  // timeouts: 2 for the whole game, then 1 fresh one per OT
  timeouts: 2,
  timeoutMs: 60_000,
  otTimeouts: 1,
  otTimeoutMs: 30_000,

  // clock stops on every whistle inside these windows
  stopH1Ms: 1 * MIN,
  stopH2Ms: 2 * MIN,

  // team fouls per half
  bonus: 7,
  doubleBonus: 10,

  // player limits
  foulOut: 5,
  techOut: 2,

  // mercy: 35 up from halftime on, or 20 up with 2 min left
  mercyLead: 35,
  mercyLateLead: 20,
  mercyLateMs: 2 * MIN,
}

// UF RecSports 6v6 volleyball rules (Fall 2023)
export const VB_RULES = {
  setsToWin: 2, // best of 3

  // win by 2, but the cap ends it no matter what
  target: 25,
  cap: 30,
  lastTarget: 15, // 3rd set
  lastCap: 20,

  timeouts: 2, // for the whole match, not per set

  // UF's sheet doesn't give these, so they follow high school rules
  timeoutMs: 60_000,
  setBreakMs: 3 * MIN,
}

// UF RecSports soccer. One entry per format, all run by the same code
export type SoccerFormat = 'outdoor' | 'indoor' | '3v3'

type SoccerRules = {
  name: string
  about: string // shown on the setup screen
  halfMs: number
  halftimeMs: number
  stopH1Ms: number // clock stops on whistles this late in the 1st half, 0 = never
  stopH2Ms: number
  mercy: { lead: number; lateLead: number; lateMs: number } // lead counts from halftime on
  coRec: { mercy: { lead: number; lateLead: number }; shootoutKicks: number } | null // null = no co-rec scoring
  yellowMs: number // timed penalty for a yellow, 0 = sits until the next sub
  blueCard: boolean // 2nd yellow for something not aggressive
  shootoutKicks: number // per team, before it goes to sudden death
  hardStop: boolean // false = let an attack finish at 0:00
}

export const SOCCER: Record<SoccerFormat, SoccerRules> = {
  // Outdoor rules, updated January 2025
  outdoor: {
    name: 'Outdoor',
    about: '7v7, two 20-minute halves',
    halfMs: 20 * MIN,
    halftimeMs: 5 * MIN,
    stopH1Ms: 0,
    stopH2Ms: 2 * MIN,
    mercy: { lead: 10, lateLead: 5, lateMs: 5 * MIN },
    coRec: { mercy: { lead: 20, lateLead: 14 }, shootoutKicks: 5 },
    yellowMs: 0,
    blueCard: false,
    shootoutKicks: 5,
    hardStop: true,
  },
  // Fall 2026 clinic, with OT and co-rec from the Fall 2022 rulebook
  indoor: {
    name: 'Indoor',
    about: '6v6, two 18-minute halves',
    halfMs: 18 * MIN,
    halftimeMs: 3 * MIN,
    stopH1Ms: 1 * MIN,
    stopH2Ms: 2 * MIN,
    mercy: { lead: 10, lateLead: 5, lateMs: 5 * MIN },
    coRec: { mercy: { lead: 20, lateLead: 14 }, shootoutKicks: 5 },
    yellowMs: 2 * MIN,
    blueCard: true,
    shootoutKicks: 4,
    hardStop: true,
  },
  // Fall 2025 clinic, with OT from the Summer 2023 rulebook
  '3v3': {
    name: '3v3',
    about: '3v3, two 15-minute halves',
    halfMs: 15 * MIN,
    halftimeMs: 3 * MIN,
    stopH1Ms: 0,
    stopH2Ms: 2 * MIN,
    mercy: { lead: 10, lateLead: 5, lateMs: 2 * MIN },
    coRec: null,
    yellowMs: 0,
    blueCard: true,
    shootoutKicks: 5,
    hardStop: false,
  },
}

export const SOCCER_OT_MS = 5 * MIN // two periods, first goal wins
export const SOCCER_EJECTIONS = 2 // this many on one team ends the game
export const GOAL_PTS = { man: 2, woman: 3 } // co-rec only, shootouts too
