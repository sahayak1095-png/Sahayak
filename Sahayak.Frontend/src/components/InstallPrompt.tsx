import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const prompt = (event: Event) => {
      event.preventDefault()
      setInstallEvent(event as InstallEvent)
    }
    const done = () => {
      setInstalled(true)
      setInstallEvent(null)
    }

    window.addEventListener('beforeinstallprompt', prompt)
    window.addEventListener('appinstalled', done)
    return () => {
      window.removeEventListener('beforeinstallprompt', prompt)
      window.removeEventListener('appinstalled', done)
    }
  }, [])

  useEffect(() => {
    if (!installEvent) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setInstallEvent(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [installEvent])

  if (!installEvent || installed) return null

  const close = () => setInstallEvent(null)

  return createPortal(
    <div className="install-prompt-backdrop" onClick={close}>
      <section
        className="install-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-prompt-title"
        aria-describedby="install-prompt-description"
        onClick={event => event.stopPropagation()}
      >
        <button
          className="install-prompt-dismiss"
          type="button"
          aria-label="Close install dialog"
          onClick={close}
        >
          ×
        </button>
        <div className="install-prompt-icon" aria-hidden="true">S</div>
        <span className="install-prompt-eyebrow">SAHA-YAK APP</span>
        <h2 id="install-prompt-title">Install Saha-yak</h2>
        <p id="install-prompt-description">Add Saha-yak to your home screen for quicker access to services and properties.</p>
        <button
          className="install-prompt-action"
          type="button"
          onClick={async () => {
            await installEvent.prompt()
            const choice = await installEvent.userChoice
            if (choice.outcome === 'accepted') setInstalled(true)
            setInstallEvent(null)
          }}
        >
          Install Saha-yak
        </button>
        <button className="install-prompt-later" type="button" onClick={close}>Maybe later</button>
      </section>
    </div>,
    document.body,
  )
}
