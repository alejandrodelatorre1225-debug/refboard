import { useState } from 'react'
import type { Cfg, Side, Sport } from './game'
import { buzz } from './hooks'
import { useOfflineReady } from './offline'
import { PINNIES } from './pinnies'
import { SOCCER, type SoccerFormat } from './rules'
import type { Action } from './store'

const SPORTS: [Sport, string][] = [
  ['basketball', 'Basketball'],
  ['volleyball', 'Volleyball'],
  ['soccer', 'Soccer'],
]

type Props = { cfg: Cfg; past: number; onPast: () => void; send: (a: Action) => void }

export function Setup({ cfg: start, past, onPast, send }: Props) {
  const [cfg, setCfg] = useState(start)
  const offline = useOfflineReady()
  const soccer = cfg.sport === 'soccer' ? SOCCER[cfg.format] : null

  // clr problems that block the start button
  let clrMsg = ''
  if (cfg.clrs.home === cfg.clrs.away)
    clrMsg = `Both teams are wearing ${PINNIES[cfg.clrs.home].name.toLowerCase()}. Pick a different color for one.`
  else if (soccer && Object.values(cfg.clrs).includes('yellow'))
    clrMsg = "Soccer teams can't wear yellow, since the refs do. Pick a different color."

  // what each option does in this sport
  const playoffNote = soccer?.shootoutKicks ? 'Ties go to overtime, then a shootout' : 'Ties go to overtime'
  let coRecNote = ''
  if (cfg.sport === 'basketball') coRecNote = 'Adds a 4-point basket'
  if (soccer?.coRec) coRecNote = 'Goals count 2 for men, 3 for women'

  const check = (key: 'playoff' | 'coRec', label: string, note: string) => (
    <label className="check">
      <input type="checkbox" checked={cfg[key]} onChange={(e) => setCfg({ ...cfg, [key]: e.target.checked })} />
      <span>
        {label}
        <small>{note}</small>
      </span>
    </label>
  )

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
    send({ do: 'start', now: Date.now(), cfg: { ...cfg, names: { home: name('home'), away: name('away') } } })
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
      {soccer && (
        <div className="formats">
          <div role="group" aria-label="Soccer format">
            {(Object.keys(SOCCER) as SoccerFormat[]).map((key) => (
              <button key={key} type="button" aria-pressed={cfg.format === key} onClick={() => setCfg({ ...cfg, format: key })}>
                {SOCCER[key].name}
              </button>
            ))}
          </div>
          <p>{soccer.about}</p>
        </div>
      )}
      {team('home', 'Home team')}
      {team('away', 'Away team')}
      <div className="opts">
        {cfg.sport !== 'volleyball' && check('playoff', 'Playoff game', playoffNote)}
        {coRecNote && check('coRec', 'Co-rec', coRecNote)}
        <div className="acts-row">
          <button type="button" onClick={() => buzz()}>
            Test buzzer
          </button>
          <button type="button" onClick={onPast}>
            Past games{past > 0 && ` (${past})`}
          </button>
        </div>
        <p className="saved">{offline ? 'Saved on this phone. Works with no signal' : ''}</p>
      </div>
      {clrMsg && <p className="warn">{clrMsg}</p>}
      <button className="main" disabled={clrMsg !== ''}>
        Start {cfg.sport === 'volleyball' ? 'match' : 'game'}
      </button>
    </form>
  )
}
