import { useEffect, useState } from 'react'
import type { Action } from './store'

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

// phones block sound until you tap, so wake the audio up on every tap
let audio: AudioContext | null = null
export function unlockAudio() {
  try {
    // iPhone: play even when the silent switch is on
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) nav.audioSession.type = 'playback'

    audio ??= new AudioContext()
    if (audio.state !== 'running') audio.resume().catch(() => {})
  } catch {
    // no audio on this device
  }
}

export function useAudioUnlock() {
  useEffect(() => {
    document.addEventListener('click', unlockAudio, true)
    return () => document.removeEventListener('click', unlockAudio, true)
  }, [])
}

const BUZZ_SEC = 1.2 // full horn

// low gym horn
export async function buzz(sec = BUZZ_SEC) {
  navigator.vibrate?.(sec < 1 ? 200 : [500, 100, 500, 100, 300]) // Android only, iPhone browsers can't vibrate
  if (!audio) return
  try {
    if (audio.state !== 'running') await audio.resume()
    const end = audio.currentTime + sec
    const vol = audio.createGain()
    vol.gain.setValueAtTime(0.6, audio.currentTime)
    vol.gain.setValueAtTime(0.6, end - 0.05)
    vol.gain.linearRampToValueAtTime(0, end) // fade out, so it doesn't click
    vol.connect(audio.destination)
    const osc = audio.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.value = 220
    osc.connect(vol)
    osc.start()
    osc.stop(end)
  } catch {
    // sound failed, but the screen still flashes
  }
}

// sound, vibrate, and flash the screen. Bump the count to replay the flash
export function useAlarm() {
  const [flash, setFlash] = useState(0)
  const alarm = () => {
    buzz()
    setFlash((n) => n + 1)
  }
  return { flash, alarm }
}

// countdown for timeouts and breaks. Sets off the alarm once at zero
export function useRest(rest: { label: string; endsAt: number } | null, alarm: () => void) {
  const ms = rest ? rest.endsAt - Date.now() : 0
  const done = rest !== null && ms <= 0
  useEffect(() => {
    if (done) alarm()
  }, [done])
  const sec = Math.ceil(ms / 1000)
  const timer = rest && !done ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : ''
  return { done, timer }
}

// game clock ran out: stop it and set off the alarm
export function useClockEnd(ended: boolean, send: (a: Action) => void, alarm: () => void) {
  useEffect(() => {
    if (!ended) return
    send({ do: 'buzzer', now: Date.now() })
    alarm()
  }, [ended])
}
