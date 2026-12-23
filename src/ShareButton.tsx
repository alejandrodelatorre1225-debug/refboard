import { useState } from 'react'

// opens the phone's share menu. Copies the text if there isn't one
export function ShareButton({ text, label }: { text: string; label: string }) {
  const [msg, setMsg] = useState('')

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text })
        return
      }
      await navigator.clipboard.writeText(text)
      setMsg('Copied')
    } catch (err) {
      if ((err as Error).name === 'AbortError') return // closed the share menu
      setMsg("Couldn't share")
    }
    setTimeout(() => setMsg(''), 2000)
  }

  return (
    <button type="button" onClick={share} aria-live="polite">
      {msg || label}
    </button>
  )
}
