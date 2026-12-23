import { useEffect, useReducer } from 'react'
import { Final } from './Final'
import { GameScreen } from './GameScreen'
import { useAudioUnlock } from './hooks'
import { Setup } from './Setup'
import { SoccerScreen } from './SoccerScreen'
import { load, reduce, save } from './store'
import { VolleyballScreen } from './VolleyballScreen'

export function App() {
  const [s, send] = useReducer(reduce, undefined, load)
  useEffect(() => save(s), [s])
  useAudioUnlock()

  if (s.phase === 'setup') return <Setup cfg={s.cfg} send={send} />
  if (s.phase === 'final') return <Final s={s} send={send} />
  if (s.cfg.sport === 'volleyball') return <VolleyballScreen s={s} send={send} />
  if (s.cfg.sport === 'soccer') return <SoccerScreen s={s} send={send} />
  return <GameScreen s={s} send={send} />
}
