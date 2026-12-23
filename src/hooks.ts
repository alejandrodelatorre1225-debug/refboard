import { useEffect, useState } from 'react'

// current time, refreshed 10x a second while something is counting down
export function useNow(on: boolean) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    setNow(Date.now())
    if (!on) return
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [on])
  return now
}

// keep the screen on during a game
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let done = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (done) lock.release()
      } catch {
        // low battery mode can refuse. Not a big deal
      }
    }
    ask()
    // the phone drops the lock when you switch apps, so ask again
    document.addEventListener('visibilitychange', ask)
    return () => {
      done = true
      document.removeEventListener('visibilitychange', ask)
      lock?.release()
    }
  }, [on])
}

// buzzer sound. Phones only allow audio after a tap, so unlock it on "start clock"
let audio: AudioContext | null = null
export function unlockAudio() {
  try {
    audio ??= new AudioContext()
    audio.resume()
  } catch {
    // no audio on this device
  }
}

export function buzz() {
  navigator.vibrate?.([400, 100, 400])
  if (!audio) return
  const osc = audio.createOscillator()
  const vol = audio.createGain()
  osc.type = 'sawtooth'
  osc.frequency.value = 220
  vol.gain.value = 0.25
  osc.connect(vol).connect(audio.destination)
  osc.start()
  osc.stop(audio.currentTime + 1.2)
}
