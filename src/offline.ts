import { useEffect, useState } from 'react'
import { load } from './store'

const supported = import.meta.env.PROD && 'serviceWorker' in navigator

// save the app to the phone, and switch to new versions safely
export function startOffline() {
  if (!supported) return
  const isUpdate = navigator.serviceWorker.controller !== null

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // only reload on the setup screen, never in the middle of a game or while typing a name
    const typing = document.activeElement instanceof HTMLInputElement
    if (isUpdate && !typing && load().phase === 'setup') location.reload()
  })
  // ask the phone not to clear our saved games when it needs space
  navigator.storage?.persist?.().catch(() => {})

  navigator.serviceWorker.register('./sw.js').catch(() => {
    // blocked, like in private mode. The app still works online
  })
}

// true once every file is saved
export function useOfflineReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (supported) navigator.serviceWorker.ready.then(() => setReady(true))
  }, [])
  return ready
}
