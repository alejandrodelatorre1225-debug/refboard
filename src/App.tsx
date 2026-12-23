import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Final } from './Final'
import { GameScreen } from './GameScreen'
import { addGame, loadHistory, removeGame, saveHistory } from './history'
import { HistoryScreen } from './HistoryScreen'
import { useAudioUnlock } from './hooks'
import { Setup } from './Setup'
import { SoccerScreen } from './SoccerScreen'
import { load, reduce, save, type Action } from './store'
import { makeTapGuard } from './tapGuard'
import { VolleyballScreen } from './VolleyballScreen'

export function App() {
  const [s, dispatch] = useReducer(reduce, undefined, load)
  const [games, setGames] = useState(loadHistory)
  const [saved, setSaved] = useState(true)
  const [showPast, setShowPast] = useState(false)
  useEffect(() => save(s), [s])
  useAudioUnlock()

  // every tap goes through the double tap guard
  const guard = useRef(makeTapGuard())
  const send = useCallback((a: Action) => {
    if (guard.current(a, Date.now())) dispatch(a)
  }, [])

  // game ended: put it in past games
  useEffect(() => {
    if (s.phase !== 'final') return
    const next = addGame(loadHistory(), s)
    setSaved(saveHistory(next))
    setGames(next)
  }, [s])

  const onDelete = (gameId: number) => {
    const next = removeGame(games, gameId)
    saveHistory(next)
    setGames(next)
  }

  // each screen starts at the top
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [s.phase, showPast])

  if (s.phase === 'setup')
    return (
      <>
        {showPast && <HistoryScreen games={games} onDelete={onDelete} onClose={() => setShowPast(false)} />}
        {/* hidden, not removed, so typed team names are still there after */}
        <div hidden={showPast}>
          <Setup cfg={s.cfg} past={games.length} onPast={() => setShowPast(true)} send={send} />
        </div>
      </>
    )
  if (s.phase === 'final') return <Final s={s} saved={saved} send={send} />
  if (s.cfg.sport === 'volleyball') return <VolleyballScreen s={s} send={send} />
  if (s.cfg.sport === 'soccer') return <SoccerScreen s={s} send={send} />
  return <GameScreen s={s} send={send} />
}
