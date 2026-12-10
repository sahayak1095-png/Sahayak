import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { adminNotificationsAPI, type AdminNotification } from '../services/api'
import { getCurrentFirebaseUser, subscribeToAuthState } from '../services/firebaseAuth'

type Props = { onNavigate: (page: string) => void }

export default function NotificationCenter({ onNavigate }: Props) {
  const { lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [items, setItems] = useState<AdminNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loadError, setLoadError] = useState('')
  const panelRef = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async () => {
    try {
      const result = await adminNotificationsAPI.get()
      setItems(result.items)
      setUnreadCount(result.unreadCount)
      setLoadError('')
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load notifications.')
    }
  }, [])

  useEffect(() => {
    let active = true
    const checkAdmin = async (user = getCurrentFirebaseUser()) => {
      if (!user) { if (active) setIsAdmin(false); return }
      try {
        const token = await user.getIdTokenResult()
        if (active) setIsAdmin(token.claims.admin === true)
      } catch { if (active) setIsAdmin(false) }
    }
    const unsubscribe = subscribeToAuthState(user => { void checkAdmin(user) })
    const handleAuth = () => { void checkAdmin() }
    window.addEventListener('focus', handleAuth)
    return () => { active = false; unsubscribe(); window.removeEventListener('focus', handleAuth) }
  }, [])

  useEffect(() => {
    if (!isAdmin) { setItems([]); setUnreadCount(0); return }
    void refresh()
    const interval = window.setInterval(() => { void refresh() }, 15000)
    return () => window.clearInterval(interval)
  }, [isAdmin, refresh])

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => { if (panelRef.current && !panelRef.current.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape) }
  }, [open])

  if (!isAdmin) return null

  const openNotification = async (item: AdminNotification) => {
    if (!item.isRead) {
      await adminNotificationsAPI.markRead(item.id)
      setItems(current => current.map(row => row.id === item.id ? { ...row, isRead: true } : row))
      setUnreadCount(current => Math.max(0, current - 1))
    }
    setOpen(false)
    onNavigate('dashboard')
  }

  const markAllRead = async () => {
    await adminNotificationsAPI.markAllRead()
    setItems(current => current.map(item => ({ ...item, isRead: true })))
    setUnreadCount(0)
  }

  return <div className="notification-center" ref={panelRef}>
    <button type="button" className="notification-trigger" aria-label={lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳು' : 'Notifications'} aria-expanded={open} onClick={() => { setOpen(value => !value); if (!open) void refresh() }}>
      <span aria-hidden="true">🔔</span><span>{lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳು' : 'Notifications'}</span>
      {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </button>
    {open && <section className="notification-panel" aria-label={lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳ ಫಲಕ' : 'Notifications panel'}>
      <div className="notification-panel-heading">
        <strong>{lang === 'kn' ? 'ಅಧಿಸೂಚನೆಗಳು' : 'Notifications'}</strong>
        <div>{unreadCount > 0 && <button type="button" onClick={() => void markAllRead()}>{lang === 'kn' ? 'ಎಲ್ಲವನ್ನೂ ಓದಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಿ' : 'Mark all read'}</button>}<button type="button" onClick={() => setOpen(false)} aria-label="Close notifications">×</button></div>
      </div>
      {loadError && <p role="alert">{loadError}</p>}
      {items.length === 0 && !loadError
        ? <div className="notification-empty"><span aria-hidden="true">✓</span><b>{lang === 'kn' ? 'ಹೊಸ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ' : 'You’re all caught up'}</b><p>{lang === 'kn' ? 'ಹೊಸ ಖರೀದಿದಾರರ ವಿಚಾರಣೆಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.' : 'New buyer enquiries will appear here.'}</p></div>
        : <div className="notification-list">{items.map(item => <button type="button" key={item.id} className={`notification-item ${item.isRead ? 'is-read' : 'is-unread'}`} onClick={() => void openNotification(item)}>
            <span className="notification-item-dot" />
            <span><strong>{item.title}</strong><small>{item.message}</small><small>{item.referenceId} · {new Date(item.createdAt).toLocaleString()}</small></span>
          </button>)}</div>}
    </section>}
  </div>
}
