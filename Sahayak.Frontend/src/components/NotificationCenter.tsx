import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'

export default function NotificationCenter() {
  const { lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => { if (panelRef.current && !panelRef.current.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape) }
  }, [open])
  return <div className="notification-center" ref={panelRef}>
    <button type="button" className="notification-trigger" aria-label={lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳು' : 'Notifications'} aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <span aria-hidden="true">🔔</span><span>{lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳು' : 'Notifications'}</span>
    </button>
    {open && <section className="notification-panel" aria-label={lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳ ಫಲಕ' : 'Notifications panel'}>
      <div className="notification-panel-heading"><strong>{lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳು' : 'Notifications'}</strong><button type="button" onClick={() => setOpen(false)} aria-label="Close notifications">×</button></div>
      <div className="notification-empty"><span aria-hidden="true">✓</span><b>{lang === 'kn' ? 'ನೀವು ಈಗಷ್ಟಕ್ಕೆ ಅಪ್‌ಡೇಟ್ ಆಗಿದ್ದೀರಿ' : 'You’re all caught up'}</b><p>{lang === 'kn' ? 'ಬುಕಿಂಗ್ ಮತ್ತು ಖಾತೆಯ ಅಪ್‌ಡೇಟ್‌ಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.' : 'Booking and account updates will appear here.'}</p></div>
    </section>}
  </div>
}
