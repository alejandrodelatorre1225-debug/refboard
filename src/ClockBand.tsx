import { fmtClock } from './game'

// the big clock at the top. The whole thing is the start and stop button
export function ClockBand(props: { period: string; left: number; running: boolean; stopTime: boolean; locked?: boolean; onTap: () => void }) {
  const { left, running, stopTime } = props
  let hint = 'Stopped. Tap to start'
  if (left <= 0) hint = 'Time is up'
  else if (running) hint = stopTime ? 'Tap to stop on every whistle' : 'Running. Tap to stop'
  return (
    <div className={`band ${running ? 'on' : 'off'}`}>
      <button className="clock" onClick={props.onTap} disabled={left <= 0 || props.locked}>
        <span className="period">{props.period}</span>
        <span className="time" role="timer">
          {fmtClock(left)}
        </span>
        <span className="hint">{props.locked ? 'Clock starts after the toss' : hint}</span>
      </button>
    </div>
  )
}
