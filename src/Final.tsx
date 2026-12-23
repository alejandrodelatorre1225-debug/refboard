import { useState } from 'react'
import { replay, summary, type Side } from './game'
import { PINNIES } from './pinnies'
import { Log } from './Sheets'
import type { Action, State } from './store'

export function Final({ s, send }: { s: State; send: (a: Action) => void }) {
  const g = replay(s.log, s.cfg)
  const [copied, setCopied] = useState('')
  const text = summary(g, s.cfg)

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
        <b>{g[side].score}</b>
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
      <div className="acts">
        <button onClick={copy}>Copy score</button>
        <button onClick={() => send({ do: 'reopen' })}>Back to game</button>
      </div>
      <p className="last" aria-live="polite">
        {copied}
      </p>
      <Log s={s} g={g} />
      <button className="main" onClick={() => send({ do: 'newGame' })}>
        New game
      </button>
      <small className="foot">Starting a new game clears this one.</small>
    </main>
  )
}
