import { useState } from 'react'
import { replay, summary, type Side } from './game'
import { PINNIES } from './pinnies'
import { Log } from './Sheets'
import { cardSummary, replaySoccer, soccerSummary, total } from './soccer'
import type { Action, State } from './store'
import { matchSummary, replayMatch } from './volleyball'

export function Final({ s, send }: { s: State; send: (a: Action) => void }) {
  const { sport } = s.cfg
  const isVb = sport === 'volleyball'
  const isSoc = sport === 'soccer'
  const g = replay(s.log, s.cfg)
  const m = replayMatch(s.vlog, s.cfg)
  const f = replaySoccer(s.slog, s.cfg)
  const [copied, setCopied] = useState('')
  const text = isVb ? matchSummary(m, s.cfg) : isSoc ? soccerSummary(f, s.cfg) : summary(g, s.cfg)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('Score copied')
    } catch {
      setCopied(text) // clipboard blocked, so show it to copy by hand
    }
  }

  const row = (side: Side) => {
    const clr = PINNIES[s.cfg.clrs[side]]
    return (
      <div className="result" style={{ background: clr.bg, color: clr.ink }}>
        <h2>{s.cfg.names[side]}</h2>
        {isVb && <span className="sets">{m.sets.map((set) => set[side]).join('  ')}</span>}
        {isSoc && f.shootout && <span className="sets">Shootout {total(f.shootout.kicks[side])}</span>}
        <b>{isVb ? m.wins[side] : isSoc ? f[side].score : g[side].score}</b>
      </div>
    )
  }

  return (
    <main className="final">
      <header className="stripes">
        <h1>Final</h1>
      </header>
      {row('home')}
      {row('away')}
      {isSoc && <p className="cardline">{cardSummary(f, s.cfg)}</p>}
      <div className="acts">
        <button onClick={copy}>Copy score</button>
        <button onClick={() => send({ do: 'reopen' })}>Back to game</button>
      </div>
      <p className="last" aria-live="polite">
        {copied}
      </p>
      <Log s={s} />
      <button className="main" onClick={() => send({ do: 'newGame' })}>
        New {isVb ? 'match' : 'game'}
      </button>
      <small className="foot">Starting a new one clears this one.</small>
    </main>
  )
}
