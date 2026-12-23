import { useEffect, useReducer } from 'react'
import { Final } from './Final'
import { GameScreen } from './GameScreen'
import { Setup } from './Setup'
import { load, reduce, save } from './store'

export function App() {
  const [s, send] = useReducer(reduce, undefined, load)
  useEffect(() => save(s), [s])

  if (s.phase === 'setup') return <Setup cfg={s.cfg} send={send} />
  if (s.phase === 'final') return <Final s={s} send={send} />
  return <GameScreen s={s} send={send} />
}
