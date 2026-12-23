import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fmtClock, type FoulKind, type Game, type Player } from './game'
import { PINNIES } from './pinnies'
import type { Action, State } from './store'

// slide-up panel. <dialog> handles focus and the Esc key for us
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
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
  const known = Object.entries(props.players)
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

      {known.length > 0 && (
        <div className="known" role="group" aria-label="Players with fouls">
          {known.map(([n, p]) => (
            <button key={n} aria-pressed={num === n} onClick={() => setNum(n)}>
              #{n} <small>{p.out ? 'out' : `${p.fouls} of 5`}</small>
            </button>
          ))}
        </div>
      )}

      <output className="num" aria-label="Jersey number">
        {num ? `#${num}` : 'Jersey number'}
      </output>
      <div className="keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} onClick={() => setNum((n) => (n + d).slice(-2))}>
            {d}
          </button>
        ))}
        <button onClick={() => setNum('')} disabled={!num}>
          Clear
        </button>
        <button onClick={() => setNum((n) => (n + '0').slice(-2))}>0</button>
      </div>
      {isOut && <p className="warn">#{num} is already out of the game. Check the number.</p>}
      <button className="main" onClick={() => props.onAdd(kind, num || null)}>
        {num ? `Add foul on #${num}` : 'Add without a number'}
      </button>
    </Sheet>
  )
}

export function LogSheet({ s, g, send, onClose }: { s: State; g: Game; send: (a: Action) => void; onClose: () => void }) {
  return (
    <Sheet title="Game log" onClose={onClose}>
      <Log s={s} g={g} send={send} />
      <button className="main quiet" onClick={() => send({ do: 'end', now: Date.now() })}>
        End game now
      </button>
    </Sheet>
  )
}

export function Log({ s, g, send }: { s: State; g: Game; send?: (a: Action) => void }) {
  if (!s.log.length) return <p className="empty">Baskets, fouls, and timeouts show up here as you add them.</p>
  return (
    <ol className="log">
      {[...s.log].reverse().map((p) => (
        <li key={p.id}>
          <time>{p.type !== 'period' && fmtClock(p.at)}</time>
          <i style={{ background: p.type === 'period' ? 'transparent' : PINNIES[s.cfg.clrs[p.side]].bg }} />
          <span>{g.notes[p.id]}</span>
          {send && p.type !== 'period' && (
            <button className="quiet" aria-label={`Remove ${g.notes[p.id]}`} onClick={() => send({ do: 'remove', id: p.id })}>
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
