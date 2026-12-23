import { useEffect, useState } from 'react'
import { ClockSheet, FoulSheet, LogSheet } from './Sheets'
import { afterBuzzer, fmtClock, inStopWindow, mercy, periodName, replay, shotsFor, type Side } from './game'
import { buzz, useNow, useWakeLock } from './hooks'
import { PINNIES } from './pinnies'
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

  // sound, vibrate, and flash the screen
  const [flash, setFlash] = useState(0)
  const alarm = () => {
    buzz()
    setFlash((n) => n + 1)
  }

  // clock hit zero
  useEffect(() => {
    if (running && over) {
      send({ do: 'buzzer', now: Date.now() })
      alarm()
    }
  }, [running, over])

  // timeout or halftime ran out
  const restMs = s.rest ? s.rest.endsAt - now : 0
  const restDone = s.rest !== null && restMs <= 0
  useEffect(() => {
    if (restDone) alarm()
  }, [restDone])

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
  const timer = s.rest && !restDone ? fmtRest(restMs) : ''
  let notice: { text: string; timer?: string; btn: string; act: Action } | null = null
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
        {/* one fixed-height slot, so the buttons above never move */}
        <div className={notice ? 'slot notice' : 'slot'}>
          <p aria-live="polite">
            {notice && (
              <strong>
                {notice.text} {notice.timer && <b className="rest">{notice.timer}</b>}
              </strong>
            )}
            <span className="last">{last ? g.notes[last.id] : 'Tap the clock at the tip'}</span>
          </p>
          {notice && <button onClick={() => send(notice.act)}>{notice.btn}</button>}
        </div>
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
      {open === 'log' && <LogSheet s={s} g={g} send={send} onClose={() => setOpen(null)} />}
      {open === 'clock' && <ClockSheet left={left} send={send} onClose={() => setOpen(null)} />}
    </main>
  )
}

const fmtRest = (ms: number) => {
  const sec = Math.ceil(ms / 1000)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}
