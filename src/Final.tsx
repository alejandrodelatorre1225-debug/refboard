import type { ReactNode } from 'react'
import type { Side } from './game'
import { PINNIES } from './pinnies'
import { getResult } from './result'
import { ShareButton } from './ShareButton'
import { Log } from './Sheets'
import type { Action, State } from './store'

// score, cards, and play log. Used right after a game and in past games
export function ResultView({ s, title, action, children }: { s: State; title: string; action: ReactNode; children: ReactNode }) {
  const r = getResult(s)
  const row = (side: Side) => {
    const clr = PINNIES[s.cfg.clrs[side]]
    return (
      <div className="result" style={{ background: clr.bg, color: clr.ink }}>
        <h2>{s.cfg.names[side]}</h2>
        {r.extra[side] && <span className="sets">{r.extra[side]}</span>}
        <b>{r.score[side]}</b>
      </div>
    )
  }
  return (
    <main className="final">
      <header className="stripes">
        <h1>{title}</h1>
      </header>
      {row('home')}
      {row('away')}
      {r.cards && <p className="cardline">{r.cards}</p>}
      <div className="acts">
        <ShareButton text={r.text} label="Share score" />
        {action}
      </div>
      <Log s={s} />
      {children}
    </main>
  )
}

export function Final({ s, saved, send }: { s: State; saved: boolean; send: (a: Action) => void }) {
  return (
    <ResultView s={s} title="Final" action={<button onClick={() => send({ do: 'reopen' })}>Back to game</button>}>
      <p className={saved ? 'saved' : 'warn'}>
        {saved ? 'Saved to past games' : "This game didn't save. Share the score before you start a new one."}
      </p>
      <button className="main" onClick={() => send({ do: 'newGame' })}>
        New {s.cfg.sport === 'volleyball' ? 'match' : 'game'}
      </button>
    </ResultView>
  )
}
