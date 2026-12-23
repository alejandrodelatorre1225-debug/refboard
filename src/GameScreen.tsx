import { useEffect, useState } from 'react'
import { ClockSheet, FoulSheet, LogSheet } from './Sheets'
import { afterBuzzer, fmtClock, inStopWindow, mercy, periodName, replay, shotsFor, type Side } from './game'
import { useAlarm, useNow, useRest, useWakeLock } from './hooks'
import { PINNIES } from './pinnies'
import { Slot, type Notice } from './Slot'
import { leftMs, type Action, type State } from './store'

type Open = null | 'clock' | 'log' | Side // a side means "foul on this team"

export function GameScreen({ s, send }: { s: State; send: (a: Action) => void }) {
  const [open, setOpen] = useState<Open>(null)
  const running = s.clock.since !== null
  const now = useNow(running || s.rest !== null)
  const left = leftMs(s.clock, now)
  const g = replay(s.log, s.cfg)
  const over = left <= 0
  const stopTime = inStopWindow(g.period, left)
  const mercyMsg = mercy(g, left)
  const last = s.log.at(-1)
  useWakeLock(true)

  const { flash, alarm } = useAlarm()
  const { done: restDone, timer } = useRest(s.rest, alarm)

  // clock hit zero
  useEffect(() => {
    if (running && over) {
      send({ do: 'buzzer', now: Date.now() })
      alarm()
    }
  }, [running, over])

  const toggle = () => {
    send({ do: 'clock', on: !running, now: Date.now() })
  }

  const openFoul = (side: Side) => {
    // late in the half a foul stops the clock, so stop it before typing the number
    if (running && stopTime) send({ do: 'clock', on: false, now: Date.now() })
    setOpen(side)
  }

  // the banner at the bottom: mercy first, then end of period, then timeout
  const next = afterBuzzer(g, s.cfg.playoff)
  let notice: Notice | null = null
  if (mercyMsg) notice = { text: mercyMsg, btn: 'End game', act: { do: 'end', now } }
  else if (over && next === 'half')
    notice = { text: 'Halftime', timer, btn: 'Set up second half', act: { do: 'nextPeriod', now } }
  else if (over && next === 'ot')
    notice = { text: 'Tied. Overtime next', timer, btn: 'Set up overtime', act: { do: 'nextPeriod', now } }
  else if (over) notice = { text: 'Game over', btn: 'End game', act: { do: 'end', now } }
  else if (s.rest)
    notice = { text: restDone ? `${s.rest.label} is over` : s.rest.label, timer, btn: 'Dismiss', act: { do: 'endRest' } }

  const team = (side: Side) => {
    const t = g[side]
    const clr = PINNIES[s.cfg.clrs[side]]
    const name = s.cfg.names[side]
    const shots = shotsFor(t.fouls + 1)
    return (
      <section className={`team ${side}`} style={{ background: clr.bg, color: clr.ink }} aria-label={name}>
        <h2>{name}</h2>
        <output className="score" aria-label={`${name} score`}>
          {t.score}
        </output>
        <div className={s.cfg.coRec ? 'pts four' : 'pts'}>
          {(s.cfg.coRec ? [1, 2, 3, 4] : [1, 2, 3]).map((pts) => (
            <button key={pts} aria-label={`${name} plus ${pts}`} onClick={() => send({ do: 'score', side, pts, now: Date.now() })}>
              +{pts}
            </button>
          ))}
        </div>
        <button className="stat" onClick={() => openFoul(side)}>
          <span>
            Foul
            <small>{shots === 'none' ? 'Next: no shots' : `Next: ${shots}`}</small>
          </span>
          <b>{t.fouls}</b>
        </button>
        <button className="stat" disabled={t.timeouts <= 0} onClick={() => send({ do: 'timeout', side, now: Date.now() })}>
          <span>
            Timeout
            <small>{t.timeouts > 0 ? 'Left' : 'None left'}</small>
          </span>
          <b>{t.timeouts}</b>
        </button>
      </section>
    )
  }

  return (
    <main className="game">
      {flash > 0 && <div key={flash} className="flash" aria-hidden="true" />}
      <div className={`band ${running ? 'on' : 'off'}`}>
        <button className="clock" onClick={toggle} disabled={over}>
          <span className="period">{periodName(g.period)}</span>
          <span className="time" role="timer">
            {fmtClock(left)}
          </span>
          <span className="hint">
            {over ? 'Time is up' : running ? (stopTime ? 'Tap to stop on every whistle' : 'Running. Tap to stop') : 'Stopped. Tap to start'}
          </span>
        </button>
      </div>

      {team('home')}
      {team('away')}

      <footer>
        <Slot notice={notice} note={last ? g.notes[last.id] : 'Tap the clock at the tip'} send={send} />
        <nav>
          <button onClick={() => send({ do: 'undo', now: Date.now() })} disabled={!last}>
            Undo
          </button>
          <button onClick={() => setOpen('log')}>Game log</button>
          <button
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
        <FoulSheet
          name={s.cfg.names[open]}
          players={g[open].players}
          onClose={() => setOpen(null)}
          onAdd={(kind, num) => {
            send({ do: 'foul', side: open, kind, num, now: Date.now() })
            setOpen(null)
          }}
        />
      )}
      {open === 'log' && <LogSheet s={s} send={send} onClose={() => setOpen(null)} />}
      {open === 'clock' && <ClockSheet left={left} send={send} onClose={() => setOpen(null)} />}
    </main>
  )
}
