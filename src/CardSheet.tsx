import { useState } from 'react'
import { NumberPad, Sheet } from './Sheets'
import type { Card, SPlayer } from './soccer'

export function CardSheet(props: {
  name: string
  players: Record<string, SPlayer>
  blueCard: boolean
  onAdd: (card: Card, num: string | null, second: boolean) => void
  onClose: () => void
}) {
  const [card, setCard] = useState<Card>('yellow')
  const [num, setNum] = useState('')
  const player = props.players[num]
  const second = card === 'yellow' && player?.yellow // a 2nd yellow sends them off
  const kinds: Card[] = props.blueCard ? ['yellow', 'blue', 'red'] : ['yellow', 'red']

  return (
    <Sheet title={`Card for ${props.name}`} onClose={props.onClose}>
      <div className="card-kinds" role="group" aria-label="Card">
        {kinds.map((k) => (
          <button key={k} className={k} aria-pressed={card === k} onClick={() => setCard(k)}>
            {k[0].toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>
      <NumberPad
        num={num}
        setNum={setNum}
        label="Players with cards"
        known={Object.entries(props.players).map(([n, p]) => [n, p.out ? 'out' : 'yellow'])}
      />
      {player?.out && <p className="warn">#{num} is already out of the game. Check the number.</p>}
      {second && !player.out ? (
        <>
          <p className="warn">
            Second yellow for #{num}, so they're out.
            {props.blueCard && ' Use blue if it was not aggressive, like an accidental lunge.'}
          </p>
          <div className="acts-row">
            {props.blueCard && (
              <button className="main quiet" onClick={() => props.onAdd('blue', num, true)}>
                Give blue
              </button>
            )}
            <button className="main" onClick={() => props.onAdd('red', num, true)}>
              Give red
            </button>
          </div>
        </>
      ) : (
        <button className="main" onClick={() => props.onAdd(card, num || null, false)}>
          {num ? `Give #${num} a ${card} card` : 'Add without a number'}
        </button>
      )}
    </Sheet>
  )
}
