import { useState } from 'react'
import { ResultView } from './Final'
import { byDay, dayText, timeOf } from './history'
import { PINNIES } from './pinnies'
import { getResult, sportName } from './result'
import { ShareButton } from './ShareButton'
import type { State } from './store'

export function HistoryScreen({ games, onDelete, onClose }: { games: State[]; onDelete: (gameId: number) => void; onClose: () => void }) {
  const [openId, setOpenId] = useState<number | null>(null)
  const [sure, setSure] = useState(false) // delete takes two taps
  const open = games.find((g) => g.gameId === openId)

  const back = () => {
    setOpenId(null)
    setSure(false)
  }

  if (open)
    return (
      <ResultView s={open} title={sportName(open)} action={<button onClick={back}>All games</button>}>
        <button
          className="main quiet"
          onClick={() => {
            if (!sure) return setSure(true)
            onDelete(open.gameId)
            back()
          }}
        >
          {sure ? 'Tap again to delete for good' : 'Delete this game'}
        </button>
      </ResultView>
    )

  return (
    <main className="final">
      <header className="stripes">
        <h1>Past games</h1>
      </header>
      {games.length === 0 && <p className="empty">Games show up here after you end them.</p>}
      {byDay(games).map(({ day, games: list }) => (
        <section key={day} className="day">
          <header>
            <h2>{day}</h2>
            <ShareButton text={dayText(day, list)} label="Share day" />
          </header>
          {list.map((g) => (
            <GameRow key={g.gameId} g={g} onOpen={() => setOpenId(g.gameId)} />
          ))}
        </section>
      ))}
      <button className="main" onClick={onClose}>
        Back
      </button>
    </main>
  )
}

function GameRow({ g, onOpen }: { g: State; onOpen: () => void }) {
  const r = getResult(g)
  return (
    <button className="past" onClick={onOpen}>
      <small>
        {sportName(g)}, {timeOf(g)}
      </small>
      {(['home', 'away'] as const).map((side) => (
        <span key={side} className={r.winner === side ? 'won' : ''}>
          <i style={{ background: PINNIES[g.cfg.clrs[side]].bg }} />
          <em>{g.cfg.names[side]}</em>
          {r.extra[side].startsWith('Shootout') && <small>{r.extra[side]}</small>}
          <b>{r.score[side]}</b>
        </span>
      ))}
    </button>
  )
}
