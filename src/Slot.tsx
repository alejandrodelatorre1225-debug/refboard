import type { Action } from './store'

export type Notice = { text: string; timer?: string; btn: string; act: Action | (() => void) }

// one fixed-height slot for banners, so the buttons above never move
export function Slot({ notice, note, send }: { notice: Notice | null; note: string; send: (a: Action) => void }) {
  const go = () => {
    if (!notice) return
    if (typeof notice.act === 'function') notice.act()
    else send(notice.act)
  }
  return (
    <div className={notice ? 'slot notice' : 'slot'}>
      <p aria-live="polite">
        {notice && (
          <strong>
            <span>{notice.text}</span>
            {notice.timer && <b className="rest">{notice.timer}</b>}
          </strong>
        )}
        <span className="last">{note}</span>
      </p>
      {notice && <button onClick={go}>{notice.btn}</button>}
    </div>
  )
}
