import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fmtClock, replay, type FoulKind, type Player, type Side } from './game'
import { PINNIES } from './pinnies'
import { replaySoccer } from './soccer'
import { canRemoveSoccer, type Action, type State } from './store'
import { replayMatch } from './volleyball'

// slide-up panel. <dialog> handles focus and the Esc key for us
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sheet">
        <header>
          <h2>{title}</h2>
          <button className="quiet" onClick={onClose}>
            Close
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

// jersey number keypad, plus shortcuts for players already in the book
export function NumberPad(props: { num: string; setNum: (n: string) => void; label: string; known: [num: string, info: string][] }) {
  const { num, setNum, known } = props
  const type = (d: string) => setNum((num + d).slice(-2))
  return (
    <>
      {known.length > 0 && (
        <div className="known" role="group" aria-label={props.label}>
          {known.map(([n, info]) => (
            <button key={n} aria-pressed={num === n} onClick={() => setNum(n)}>
              #{n} <small>{info}</small>
            </button>
          ))}
        </div>
      )}
      <output className="num" aria-label="Jersey number">
        {num ? `#${num}` : 'Jersey number'}
      </output>
      <div className="keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} onClick={() => type(d)}>
            {d}
          </button>
        ))}
        <button onClick={() => setNum('')} disabled={!num}>
          Clear
        </button>
        <button onClick={() => type('0')}>0</button>
      </div>
    </>
  )
}

const KINDS: [FoulKind, string][] = [
  ['common', 'Common'],
  ['shooting', 'Shooting'],
  ['offensive', 'Offensive'],
  ['technical', 'Technical'],
  ['flagrant', 'Flagrant'],
]

export function FoulSheet(props: {
  name: string
  players: Record<string, Player>
  onAdd: (kind: FoulKind, num: string | null) => void
  onClose: () => void
}) {
  const [kind, setKind] = useState<FoulKind>('common')
  const [num, setNum] = useState('')
  const isOut = props.players[num]?.out

  return (
    <Sheet title={`Foul on ${props.name}`} onClose={props.onClose}>
      <div className="kinds" role="group" aria-label="Foul type">
        {KINDS.map(([k, label]) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {label}
          </button>
        ))}
      </div>

      <NumberPad
        num={num}
        setNum={setNum}
        label="Players with fouls"
        known={Object.entries(props.players).map(([n, p]) => [n, p.out ? 'out' : `${p.fouls} of 5`])}
      />
      {isOut && <p className="warn">#{num} is already out of the game. Check the number.</p>}
      <button className="main" onClick={() => props.onAdd(kind, num || null)}>
        {num ? `Add foul on #${num}` : 'Add without a number'}
      </button>
    </Sheet>
  )
}

export function LogSheet({ s, send, onClose }: { s: State; send: (a: Action) => void; onClose: () => void }) {
  return (
    <Sheet title="Game log" onClose={onClose}>
      <Log s={s} send={send} />
      <button className="main quiet" onClick={() => send({ do: 'end', now: Date.now() })}>
        End {s.cfg.sport === 'volleyball' ? 'match' : 'game'} now
      </button>
    </Sheet>
  )
}

type Row = { id: number; when: string; side: Side | null; text: string; canRemove: boolean }

// clock sports show the time, volleyball shows the score
function logRows(s: State): Row[] {
  if (s.cfg.sport === 'volleyball') {
    const { notes } = replayMatch(s.vlog, s.cfg)
    const start = s.vlog.findLastIndex((p) => p.type === 'set')
    return s.vlog.map((p, i) => ({
      id: p.id,
      when: p.type === 'set' ? '' : notes[p.id].score,
      side: p.type === 'set' ? null : p.side,
      text: notes[p.id].text,
      canRemove: i > start,
    }))
  }
  if (s.cfg.sport === 'soccer') {
    const { notes, period } = replaySoccer(s.slog, s.cfg)
    return s.slog.map((p) => ({
      id: p.id,
      when: p.type === 'goal' || p.type === 'card' ? fmtClock(p.at) : '',
      side: p.type === 'goal' || p.type === 'card' ? p.side : null,
      text: notes[p.id],
      canRemove: canRemoveSoccer(p, period),
    }))
  }
  const { notes } = replay(s.log, s.cfg)
  return s.log.map((p) => ({
    id: p.id,
    when: p.type === 'period' ? '' : fmtClock(p.at),
    side: p.type === 'period' ? null : p.side,
    text: notes[p.id],
    canRemove: p.type !== 'period',
  }))
}

export function Log({ s, send }: { s: State; send?: (a: Action) => void }) {
  const rows = logRows(s)
  if (!rows.length) return <p className="empty">Every point, foul, and timeout shows up here as you add it.</p>
  return (
    <ol className="log">
      {rows.reverse().map((r) => (
        <li key={r.id}>
          <time>{r.when}</time>
          <i style={{ background: r.side ? PINNIES[s.cfg.clrs[r.side]].bg : 'transparent' }} />
          <span>{r.text}</span>
          {send && r.canRemove && (
            <button className="quiet" aria-label={`Remove ${r.text}`} onClick={() => send({ do: 'remove', id: r.id })}>
              Remove
            </button>
          )}
        </li>
      ))}
    </ol>
  )
}

export function ClockSheet({ left, send, onClose }: { left: number; send: (a: Action) => void; onClose: () => void }) {
  const steps: [string, number][] = [
    ['1 min', 60_000],
    ['10 sec', 10_000],
    ['1 sec', 1_000],
  ]
  return (
    <Sheet title="Fix clock" onClose={onClose}>
      <output className="num">{fmtClock(left)}</output>
      <div className="steps">
        {steps.map(([label, ms]) => (
          <div key={label}>
            <button aria-label={`Take off ${label}`} onClick={() => send({ do: 'setClock', ms: left - ms })}>
              −
            </button>
            <span>{label}</span>
            <button aria-label={`Add ${label}`} onClick={() => send({ do: 'setClock', ms: left + ms })}>
              +
            </button>
          </div>
        ))}
      </div>
      <button className="main" onClick={onClose}>
        Done
      </button>
    </Sheet>
  )
}
