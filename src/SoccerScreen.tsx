import { useEffect, useState } from 'react'
import { CardSheet } from './CardSheet'
import { ClockBand } from './ClockBand'
import { other, type Side } from './game'
import { buzz, useAlarm, useClockEnd, useNow, useRest, useWakeLock } from './hooks'
import { PINNIES } from './pinnies'
import { GOAL_PTS, SOCCER_EJECTIONS } from './rules'
import { ClockSheet, LogSheet } from './Sheets'
import { Slot, type Notice } from './Slot'
import * as soc from './soccer'
import { leftMs, type Action, type State } from './store'

type Open = null | 'clock' | 'log' | Side // a side means "card for this team"

export function SoccerScreen({ s, send }: { s: State; send: (a: Action) => void }) {
  const [open, setOpen] = useState<Open>(null)
  const [tossOpen, setTossOpen] = useState(false)
  const running = s.clock.since !== null
  const now = useNow(running || s.rest !== null)
  const left = leftMs(s.clock, now)
  const over = left <= 0
  useWakeLock(true)
  const { flash, alarm } = useAlarm()
  const { timer } = useRest(s.rest, alarm)
  useClockEnd(running && over, send, alarm)

  const { cfg } = s
  const names = cfg.names
  const g = soc.replaySoccer(s.slog, cfg)
  const rules = soc.soccerRules(cfg)
  const coRec = soc.isCoRec(cfg)
  const stopTime = soc.soccerStopTime(g, cfg, left)
  const next = soc.soccerNext(g, cfg)
  const so = g.shootout
  const last = s.slog.at(-1)
  const done = g.golden !== null || so?.winner != null

  // shootout progress. An extra round only starts when it's still tied
  const rounds = soc.shootoutRounds(cfg)
  let soHint = `${rounds} kicks each`
  if (so) {
    const { home, away } = so.kicks
    const round = Math.min(home.length, away.length) + 1
    if (round > rounds && !so.winner) soHint = coRec ? `Tied, round ${round}` : 'Sudden death'
  }

  // coin toss: to start the game, OT, and the shootout
  const toss = g.period === 0 || (tossOpen && over && !so && !done && (next === 'ot' || next === 'shootout'))

  // timed yellow cards (indoor)
  const pens = soc.penalties(g, cfg, s.pens, soc.played(g, cfg, left))
  const waiting = pens.find((p) => p.left === null)
  const back = pens.find((p) => p.left === 0 && !s.acked.includes(p.id))
  useEffect(() => {
    if (back) buzz(0.3) // short beep, so it doesn't sound like the end of the half
  }, [back?.id])
  const who = (p: soc.Penalty) => `${names[p.side]}${p.num !== null ? ` #${p.num}` : ' player'}`

  // the banner at the bottom, most important first
  const end: Action = { do: 'end', now }
  const ejected = (['home', 'away'] as const).find((x) => g[x].cards.red >= SOCCER_EJECTIONS)
  const mercy = soc.soccerMercy(g, cfg, left)
  let notice: Notice | null = null
  if (toss) notice = null
  else if (done) notice = { text: `${names[(g.golden ?? so!.winner)!]} wins`, btn: 'End game', act: end }
  else if (ejected) notice = { text: `${names[ejected]}: ${SOCCER_EJECTIONS} ejections, default`, btn: 'End game', act: end }
  else if (mercy) notice = { text: mercy, btn: 'End game', act: end }
  else if (over && !so) {
    if (next === 'half') notice = { text: 'Halftime', timer, btn: 'Set up second half', act: { do: 'startPeriod', kick: 'home', now } }
    else if (next === 'ot') notice = { text: 'Tied. Overtime next', btn: 'Coin toss', act: () => setTossOpen(true) }
    else if (next === 'ot2') notice = { text: 'Still tied. Switch ends', btn: 'Set up 2nd overtime', act: { do: 'startPeriod', kick: 'home', now } }
    else if (next === 'shootout') notice = { text: 'Still tied. Shootout next', btn: 'Coin toss', act: () => setTossOpen(true) }
    else notice = { text: 'Game over', btn: 'End game', act: end }
  } else if (waiting) notice = { text: `${who(waiting)} penalty`, btn: 'Start 2:00', act: { do: 'startPen', now } }
  else if (back) notice = { text: `${who(back)} can come back`, btn: 'OK', act: { do: 'ackPen', id: back.id } }

  let note = last ? g.notes[last.id] : ''
  if (toss) note = next === 'shootout' ? 'Tap the team that shoots first' : 'Tap the team that kicks off'
  else if (over && !so && !done && !rules.hardStop) note = 'If a team is attacking, let it finish'
  else if (waiting && notice?.btn === 'Start 2:00') note = 'Tap when the ball is back in play'

  const pickToss = (side: Side) => {
    send(next === 'shootout' ? { do: 'startShootout', first: side, now: Date.now() } : { do: 'startPeriod', kick: side, now: Date.now() })
    setTossOpen(false)
  }

  const openCard = (side: Side) => {
    // late in a half the whistle stops the clock, so stop it before typing the number
    if (running && stopTime) send({ do: 'clock', on: false, now: Date.now() })
    setOpen(side)
  }

  const goal = (side: Side, pts: number) => send({ do: 'goal', side, pts, now: Date.now() })
  const canScore = !done && !so

  // top line of a team panel: who is off right now
  const status = (side: Side) => {
    const timed = pens.filter((p) => p.side === side && p.left !== 0)
    const bits = timed.slice(0, 2).map((p) => `${p.num !== null ? `#${p.num} ` : ''}${p.left === null ? '2:00' : fmtPen(p.left)}`)
    const short = g[side].out + timed.length
    if (short) bits.unshift(`Down ${short}`)
    return bits.join('  ')
  }

  const main = (side: Side) => {
    if (toss)
      return (
        <button className="point" onClick={() => pickToss(side)}>
          <span className="pick-serve">{next === 'shootout' ? 'Shoots first' : 'Kicks off'}</span>
        </button>
      )
    if (so) return <Kicks side={side} so={so} cfg={cfg} rounds={rounds} send={send} />

    const score = (
      <>
        <span className="serve">{status(side)}</span>
        <output className="score" aria-label={`${names[side]} score`}>
          {g[side].score}
        </output>
      </>
    )
    if (!coRec)
      return (
        <button className="point" aria-label={`Goal ${names[side]}`} disabled={!canScore} onClick={() => goal(side, 1)}>
          {score}
          <span className="alert">{canScore ? 'Tap for goal' : ''}</span>
        </button>
      )
    // co-rec: a goal is worth more when a woman scores
    return (
      <>
        <div className="point plain">{score}</div>
        <div className="pts two">
          <button disabled={!canScore} aria-label={`${names[side]} man scored`} onClick={() => goal(side, GOAL_PTS.man)}>
            +{GOAL_PTS.man}
            <small>Man</small>
          </button>
          <button disabled={!canScore} aria-label={`${names[side]} woman scored`} onClick={() => goal(side, GOAL_PTS.woman)}>
            +{GOAL_PTS.woman}
            <small>Woman</small>
          </button>
        </div>
      </>
    )
  }

  const team = (side: Side) => {
    const clr = PINNIES[cfg.clrs[side]]
    const { cards } = g[side]
    return (
      <section className={`team ${side}`} style={{ background: clr.bg, color: clr.ink }} aria-label={names[side]}>
        <h2>{names[side]}</h2>
        {main(side)}
        <button className="stat" disabled={toss || done} onClick={() => openCard(side)}>
          <span>Card</span>
          <span className="cards">
            {(['yellow', 'blue', 'red'] as const).map(
              (c) =>
                cards[c] > 0 && (
                  <i key={c} className={c} aria-label={`${cards[c]} ${c}`}>
                    {cards[c]}
                  </i>
                ),
            )}
          </span>
        </button>
      </section>
    )
  }

  return (
    <main className="game soc">
      {flash > 0 && <div key={flash} className="flash" aria-hidden="true" />}
      {so ? (
        <div className="band on">
          <div className="clock">
            <span className="period">Shootout</span>
            <span className="time">
              {g.home.score}-{g.away.score}
            </span>
            <span className="hint">
              {soHint}
            </span>
          </div>
        </div>
      ) : (
        <ClockBand
          period={g.period === 0 ? rules.name : soc.soccerPeriodName(g)}
          left={left}
          running={running}
          stopTime={stopTime}
          locked={toss || done}
          onTap={() => send({ do: 'clock', on: !running, now: Date.now() })}
        />
      )}

      {team('home')}
      {team('away')}

      <footer>
        <Slot notice={notice} note={note} send={send} />
        <nav>
          <button
            disabled={!last}
            onClick={() => (toss && g.period > 0 ? setTossOpen(false) : send({ do: 'undo', now: Date.now() }))}
          >
            Undo
          </button>
          <button onClick={() => setOpen('log')}>Game log</button>
          <button
            disabled={toss || so !== null}
            onClick={() => {
              if (running) send({ do: 'clock', on: false, now: Date.now() })
              setOpen('clock')
            }}
          >
            Fix clock
          </button>
        </nav>
      </footer>

      {(open === 'home' || open === 'away') && (
        <CardSheet
          name={names[open]}
          players={g[open].players}
          blueCard={rules.blueCard}
          onClose={() => setOpen(null)}
          onAdd={(card, num, second) => {
            send({ do: 'card', side: open, card, num, second, now: Date.now() })
            setOpen(null)
          }}
        />
      )}
      {open === 'log' && <LogSheet s={s} send={send} onClose={() => setOpen(null)} />}
      {open === 'clock' && <ClockSheet left={left} send={send} onClose={() => setOpen(null)} />}
    </main>
  )
}

// one team's side of the shootout
function Kicks(props: { side: Side; so: soc.Shootout; cfg: State['cfg']; rounds: number; send: (a: Action) => void }) {
  const { side, so, cfg, send } = props
  const mine = so.kicks[side]
  const up = so.up === side && !so.winner
  const name = cfg.names[side]
  const who = soc.shooter(so, side)
  const pick = soc.isCoRec(cfg) && !who // co-rec: choose a man or woman to start
  const kick = (made: boolean) => send({ do: 'kick', made, now: Date.now() })
  const order = (g: soc.Gender) => send({ do: 'order', who: g, now: Date.now() })
  // show the current group of rounds, so sudden death doesn't overflow
  const slots = Math.max(props.rounds, mine.length, so.kicks[other(side)].length)
  const from = Math.max(0, slots - props.rounds)
  return (
    <>
      <div className="point plain">
        <span className="serve">{!up ? '' : pick ? 'Who starts?' : who ? `${who === 'man' ? 'Man' : 'Woman'} shooting` : 'Shooting'}</span>
        <output className="score" aria-label={`${name} shootout score`}>
          {soc.total(mine)}
        </output>
        <span className="dots">
          {Array.from({ length: slots - from }, (_, i) => mine[from + i]).map((k, i) => (
            <i key={i} className={k === undefined ? '' : k > 0 ? 'in' : 'miss'} />
          ))}
        </span>
      </div>
      <div className="pts two kick">
        {pick ? (
          <>
            <button disabled={!up} aria-label={`${name} starts with a man`} onClick={() => order('man')}>
              Man
            </button>
            <button disabled={!up} aria-label={`${name} starts with a woman`} onClick={() => order('woman')}>
              Woman
            </button>
          </>
        ) : (
          <>
            <button disabled={!up} aria-label={`${name} goal`} onClick={() => kick(true)}>
              {who ? `Goal +${GOAL_PTS[who]}` : 'Goal'}
            </button>
            <button disabled={!up} aria-label={`${name} miss`} onClick={() => kick(false)}>
              Miss
            </button>
          </>
        )}
      </div>
    </>
  )
}

const fmtPen = (ms: number) => {
  const sec = Math.ceil(ms / 1000)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}
