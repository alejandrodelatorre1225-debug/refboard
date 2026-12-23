import { useState } from 'react'
import type { Side } from './game'
import { useAlarm, useNow, useRest, useWakeLock } from './hooks'
import { PINNIES } from './pinnies'
import { LogSheet } from './Sheets'
import { Slot, type Notice } from './Slot'
import type { Action, State } from './store'
import { nextFirst, pointAlert, replayMatch, setGoal, sidesSwitched } from './volleyball'

export function VolleyballScreen({ s, send }: { s: State; send: (a: Action) => void }) {
  const [logOpen, setLogOpen] = useState(false)
  const [tossOpen, setTossOpen] = useState(false)
  const now = useNow(s.rest !== null)
  const { flash, alarm } = useAlarm()
  const { done: restDone, timer } = useRest(s.rest, alarm)
  useWakeLock(true)

  const m = replayMatch(s.vlog, s.cfg)
  const setNo = m.sets.length
  const set = m.sets.at(-1)
  const names = s.cfg.names
  const last = s.vlog.at(-1)
  const next = nextFirst(m)

  // before set 1 and set 3, the ref taps whoever serves first
  const toss = setNo === 0 || (tossOpen && m.setWinner !== null && !m.winner)
  const shownSet = toss ? setNo + 1 : setNo
  const goal = setGoal(shownSet)

  // left and right match the real court
  const flip = sidesSwitched(m) !== s.swapped
  const order: Side[] = flip ? ['away', 'home'] : ['home', 'away']

  // the banner at the bottom
  let notice: Notice | null = null
  if (m.winner) notice = { text: `${names[m.winner]} wins the match`, btn: 'End match', act: { do: 'end', now } }
  else if (m.setWinner && !toss)
    notice = {
      text: `${names[m.setWinner]} wins set ${setNo}`,
      timer,
      btn: next === 'toss' ? 'Coin toss' : `Start set ${setNo + 1}`,
      act: next === 'toss' ? () => setTossOpen(true) : { do: 'startSet', first: next },
    }
  else if (s.rest && !toss)
    notice = { text: restDone ? `${s.rest.label} is over` : s.rest.label, timer, btn: 'Dismiss', act: { do: 'endRest' } }

  let note = last ? m.notes[last.id].text : ''
  if (m.setWinner && !m.winner && !toss)
    note = next === 'toss' ? 'Toss again for serve or side' : `Switch sides. ${names[next]} serves first`

  const team = (side: Side) => {
    const clr = PINNIES[s.cfg.clrs[side]]
    const alert = pointAlert(m, side)
    const serving = m.serving === side && !m.setWinner
    return (
      <section key={side} className="team" style={{ background: clr.bg, color: clr.ink }} aria-label={names[side]}>
        <h2>{names[side]}</h2>
        {toss ? (
          <button
            className="point"
            onClick={() => {
              send({ do: 'startSet', first: side })
              setTossOpen(false)
            }}
          >
            <span className="pick-serve">Serves first</span>
          </button>
        ) : (
          <button
            className="point"
            aria-label={`Point ${names[side]}`}
            disabled={m.setWinner !== null}
            onClick={() => send({ do: 'point', side, now: Date.now() })}
          >
            <span className="serve">{serving && <Ball />}{serving && 'Serving'}</span>
            <output className="score" aria-label={`${names[side]} score`}>
              {set?.[side]}
            </output>
            <span className="alert">{alert ?? (m.setWinner ? '' : 'Tap for point')}</span>
          </button>
        )}
        <button
          className="stat"
          disabled={toss || m.setWinner !== null || m.timeouts[side] <= 0}
          onClick={() => send({ do: 'timeout', side, now: Date.now() })}
        >
          <span>
            Timeout
            <small>{m.timeouts[side] > 0 ? 'Left this match' : 'None left'}</small>
          </span>
          <b>{m.timeouts[side]}</b>
        </button>
      </section>
    )
  }

  const [l, r] = order
  const done = m.sets.slice(0, m.setWinner ? setNo : setNo - 1)

  return (
    <main className="game vb">
      {flash > 0 && <div key={flash} className="flash" aria-hidden="true" />}
      <div className="band on">
        <div className="clock">
          <span className="period">Set {shownSet}</span>
          <span className="time" aria-label={`Sets won: ${names[l]} ${m.wins[l]}, ${names[r]} ${m.wins[r]}`}>
            {m.wins[l]}-{m.wins[r]}
          </span>
          <span className="hint">
            {done.length ? `Sets: ${done.map((d) => `${d[l]}-${d[r]}`).join(', ')}` : 'Sets won'}
          </span>
          <span className="hint">
            To {goal.target}, win by 2, cap {goal.cap}
          </span>
        </div>
      </div>

      {order.map(team)}

      <footer>
        <Slot notice={notice} note={toss ? 'Tap the team that serves first' : note} send={send} />
        <nav>
          <button onClick={() => (toss && setNo > 0 ? setTossOpen(false) : send({ do: 'undo', now: Date.now() }))} disabled={!last}>
            Undo
          </button>
          <button onClick={() => setLogOpen(true)}>Game log</button>
          <button onClick={() => send({ do: 'swap' })}>Swap sides</button>
        </nav>
      </footer>

      {logOpen && <LogSheet s={s} send={send} onClose={() => setLogOpen(false)} />}
    </main>
  )
}

const Ball = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 12C12 7 9 3.500 5.500 4.500M12 12c4.300-2.500 9-1.500 9.800 1.800M12 12c-4.300 2.500-5.500 7-3 9.600" />
  </svg>
)
