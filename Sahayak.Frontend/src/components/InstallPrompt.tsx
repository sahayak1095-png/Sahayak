import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem('sahayak-install-dismissed') === 'true')
  const [welcomeComplete, setWelcomeComplete] = useState(() => localStorage.getItem('sahayak-welcome-complete') === 'true')

  useEffect(() => {
    const prompt = (event: Event) => {
      event.preventDefault()
      setInstallEvent(event as InstallEvent)
    }
    const done = () => { setInstalled(true); setInstallEvent(null) }
    const welcomeDone = () => setWelcomeComplete(true)
    window.addEventListener('beforeinstallprompt', prompt)
    window.addEventListener('appinstalled', done)
    window.addEventListener('sahayak-welcome-complete', welcomeDone)
    return () => {
      window.removeEventListener('beforeinstallprompt', prompt)
      window.removeEventListener('appinstalled', done)
      window.removeEventListener('sahayak-welcome-complete', welcomeDone)
    }
  }, [])

  if (!installEvent || installed || dismissed || !welcomeComplete) return null
  const close = () => { localStorage.setItem('sahayak-install-dismissed', 'true'); setDismissed(true) }

  return createPortal(
    <aside className="sahayak-install-banner" aria-label="Install Saha-yak">
      <div className="sahayak-install-banner-icon" aria-hidden="true">S</div>
      <div className="sahayak-install-banner-copy">
        <strong>Install Saha-yak</strong>
        <span>Add it to your home screen for quick access.</span>
      </div>
      <button type="button" className="sahayak-install-banner-action" onClick={async () => {
        await installEvent.prompt()
        const choice = await installEvent.userChoice
        if (choice.outcome === 'accepted') setInstalled(true)
        close()
      }}>Install</button>
      <button type="button" className="sahayak-install-banner-close" aria-label="Maybe later" onClick={close}>×</button>
    </aside>,
    document.body,
  )
}
