import { useState } from 'react'
import type { Cfg, Side, Sport } from './game'
import { buzz } from './hooks'
import { PINNIES } from './pinnies'
import type { Action } from './store'

const SPORTS: [Sport, string][] = [
  ['basketball', 'Basketball'],
  ['volleyball', 'Volleyball'],
]

export function Setup({ cfg: start, send }: { cfg: Cfg; send: (a: Action) => void }) {
  const [cfg, setCfg] = useState(start)
  const sameClr = cfg.clrs.home === cfg.clrs.away

  // picking a clr also renames the team, unless a real name was typed
  const pickClr = (side: Side, clr: string) => {
    const old = cfg.names[side]
    const isDefault = !old.trim() || old === PINNIES[cfg.clrs[side]].name
    setCfg({
      ...cfg,
      clrs: { ...cfg.clrs, [side]: clr },
      names: { ...cfg.names, [side]: isDefault ? PINNIES[clr].name : old },
    })
  }

  const go = () => {
    const name = (s: Side) => cfg.names[s].trim() || PINNIES[cfg.clrs[s]].name
    send({ do: 'start', cfg: { ...cfg, names: { home: name('home'), away: name('away') } } })
  }

  const team = (side: Side, label: string) => {
    const p = PINNIES[cfg.clrs[side]]
    return (
      <fieldset className="pick" style={{ background: p.bg, color: p.ink }}>
        <legend className="sr">{label}</legend>
        <label>
          {label}
          <input
            value={cfg.names[side]}
            maxLength={18}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setCfg({ ...cfg, names: { ...cfg.names, [side]: e.target.value } })}
          />
        </label>
        <div className="swatches">
          {Object.entries(PINNIES).map(([key, c]) => (
            <button
              key={key}
              type="button"
              aria-label={c.name}
              aria-pressed={cfg.clrs[side] === key}
              style={{ background: c.bg, color: c.ink }}
              onClick={() => pickClr(side, key)}
            />
          ))}
        </div>
      </fieldset>
    )
  }

  return (
    <form className="setup" onSubmit={(e) => (e.preventDefault(), go())}>
      <header className="stripes">
        <h1>RefBoard</h1>
      </header>
      <div className="sports" role="group" aria-label="Sport">
        {SPORTS.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={cfg.sport === key} onClick={() => setCfg({ ...cfg, sport: key })}>
            {label}
          </button>
        ))}
      </div>
      {team('home', 'Home team')}
      {team('away', 'Away team')}
      <div className="opts">
        {cfg.sport === 'basketball' && (
          <>
        <label className="check">
          <input type="checkbox" checked={cfg.playoff} onChange={(e) => setCfg({ ...cfg, playoff: e.target.checked })} />
          <span>
            Playoff game
            <small>Ties go to overtime</small>
          </span>
        </label>
        <label className="check">
          <input type="checkbox" checked={cfg.coRec} onChange={(e) => setCfg({ ...cfg, coRec: e.target.checked })} />
          <span>
            Co-rec
            <small>Adds a 4-point basket</small>
          </span>
        </label>
          </>
        )}
        <button type="button" onClick={buzz}>
          Test buzzer
        </button>
      </div>
      {sameClr && <p className="warn">Both teams are wearing {PINNIES[cfg.clrs.home].name.toLowerCase()}. Pick a different color for one.</p>}
      <button className="main" disabled={sameClr}>
        Start {cfg.sport === 'volleyball' ? 'match' : 'game'}
      </button>
    </form>
  )
}
