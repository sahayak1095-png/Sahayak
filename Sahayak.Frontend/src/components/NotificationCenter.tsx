import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { notificationsAPI, type MarketplaceNotification } from '../services/api'

export default function NotificationCenter() {
  const { lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<MarketplaceNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const panelRef = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async () => {
    try {
      const result = await notificationsAPI.getMine()
      setItems(result.items)
      setUnreadCount(result.unreadCount)
      setError('')
    } catch {
      // Signed-out visitors can browse the public site; notifications load after sign-in.
    }
  }, [])

  useEffect(() => {
    void refresh()
    const poll = window.setInterval(() => { void refresh() }, 45000)
    return () => window.clearInterval(poll)
  }, [refresh])

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => { if (panelRef.current && !panelRef.current.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape) }
  }, [open])

  const markRead = async (item: MarketplaceNotification) => {
    if (item.isRead) return
    try {
      await notificationsAPI.markRead(item.id)
      setItems(current => current.map(row => row.id === item.id ? { ...row, isRead: true } : row))
      setUnreadCount(current => Math.max(0, current - 1))
    } catch {
      setError(lang === 'kn' ? 'ಅಧಿಸೂಚನೆಯನ್ನು ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not update this notification. Try again.')
    }
  }

  const markAllRead = async () => {
    setLoading(true)
    setError('')
    try {
      await notificationsAPI.markAllRead()
      setItems(current => current.map(item => ({ ...item, isRead: true })))
      setUnreadCount(0)
    } catch {
      setError(lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳನ್ನು ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not mark notifications as read.')
    } finally {
      setLoading(false)
    }
  }

  return <div className="notification-center" ref={panelRef}>
    <button type="button" className="notification-trigger" aria-label={lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳು' : 'Notifications'} aria-expanded={open} onClick={() => { setOpen(value => !value); void refresh() }}>
      <span aria-hidden="true">🔔</span><span>{lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳು' : 'Notifications'}</span>
      {unreadCount > 0 && <span className="notification-count" aria-label={`${unreadCount} unread`}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </button>
    {open && <section className="notification-panel" aria-label={lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳ ಫಲಕ' : 'Notifications panel'}>
      <div className="notification-panel-heading">
        <strong>{lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳು' : 'Notifications'}</strong>
        <div className="notification-panel-actions">
          {unreadCount > 0 && <button type="button" disabled={loading} onClick={() => void markAllRead()}>{lang === 'kn' ? 'ಎಲ್ಲವನ್ನೂ ಓದಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಿ' : 'Mark all read'}</button>}
          <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications">×</button>
        </div>
      </div>
      {error && <p className="notification-error" role="alert">{error}</p>}
      {items.length === 0
        ? <div className="notification-empty"><span aria-hidden="true">✓</span><b>{lang === 'kn' ? 'ನೀವು ಈಗಷ್ಟಕ್ಕೆ ಅಪ್‌ಡೇಟ್ ಆಗಿದ್ದೀರಿ' : 'You’re all caught up'}</b><p>{lang === 'kn' ? 'ಬುಕಿಂಗ್ ಮತ್ತು ಆಸ್ತಿ ಅಪ್‌ಡೇಟ್‌ಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.' : 'Booking and property updates will appear here.'}</p></div>
        : <div className="notification-list">{items.map(item => <button type="button" key={item.id} className={`notification-item ${item.isRead ? 'is-read' : 'is-unread'}`} onClick={() => void markRead(item)}>
          <span className="notification-item-dot" aria-hidden="true" />
          <span className="notification-item-copy"><b>{item.title}</b><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString(lang === 'kn' ? 'kn-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</small></span>
        </button>)}</div>}
    </section>}
  </div>
}
