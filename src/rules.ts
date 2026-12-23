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
