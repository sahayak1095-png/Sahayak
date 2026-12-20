import { useCallback, useEffect, useMemo, useState } from 'react'
import { requestsAPI, type ServiceRequest } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'

type Notice = { id: string; referenceId: string; title: string; message: string; createdAt: string; read: boolean }
type Snapshot = Record<string, string>

const storageKey = () => `sahayak-customer-notifications:${getCurrentFirebaseUser()?.uid || 'guest'}`
const snapshotKey = () => `sahayak-booking-statuses:${getCurrentFirebaseUser()?.uid || 'guest'}`

function readJson<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback } catch { return fallback }
}

export default function CustomerNotificationsPanel() {
  const [notices, setNotices] = useState<Notice[]>(() => readJson<Notice[]>(storageKey(), []))
  const [open, setOpen] = useState(false)
  const [checking, setChecking] = useState(false)
  const [lastChecked, setLastChecked] = useState('')

  const refresh = useCallback(async () => {
    if (!getCurrentFirebaseUser()) return
    setChecking(true)
    try {
      const bookings: ServiceRequest[] = await requestsAPI.getMine()
      const previous = readJson<Snapshot | null>(snapshotKey(), null)
      const current: Snapshot = {}
      for (const booking of bookings) current[String(booking.id)] = booking.status
      if (previous) {
        const changed = bookings.filter(booking => previous[String(booking.id)] && previous[String(booking.id)] !== booking.status)
        if (changed.length) {
          setNotices(existing => {
            const additions = changed.map(booking => ({
              id: `${booking.id}:${booking.status}:${booking.updatedAt}`,
              referenceId: booking.referenceId,
              title: `Booking ${booking.status}`,
              message: `Your ${booking.category} request is now ${booking.status.toLowerCase()}.`,
              createdAt: booking.updatedAt || new Date().toISOString(),
              read: false
            }))
            const merged = [...additions, ...existing].filter((item, index, all) => all.findIndex(other => other.id === item.id) === index).slice(0, 40)
            localStorage.setItem(storageKey(), JSON.stringify(merged))
            return merged
          })
        }
      }
      localStorage.setItem(snapshotKey(), JSON.stringify(current))
      setLastChecked(new Date().toISOString())
    } catch {
      // Keep previously received notifications visible if the booking service is temporarily unavailable.
    } finally { setChecking(false) }
  }, [])

  useEffect(() => {
    void refresh()
    const interval = window.setInterval(() => { void refresh() }, 60000)
    return () => window.clearInterval(interval)
  }, [refresh])

  const unread = useMemo(() => notices.filter(item => !item.read).length, [notices])
  const markAllRead = () => {
    setNotices(current => {
      const next = current.map(item => ({ ...item, read: true }))
      localStorage.setItem(storageKey(), JSON.stringify(next))
      return next
    })
  }
  const markRead = (id: string) => {
    setNotices(current => {
      const next = current.map(item => item.id === id ? { ...item, read: true } : item)
      localStorage.setItem(storageKey(), JSON.stringify(next))
      return next
    })
  }

  return <section className="customer-notifications" aria-label="Booking notifications">
    <div className="customer-notifications-heading">
      <div><span className="customer-notifications-kicker">BOOKING UPDATES</span><h3>Notifications</h3><p>Changes to your service booking status.</p></div>
      <button type="button" className="customer-notification-trigger" aria-expanded={open} onClick={() => setOpen(value => !value)}>
        <span aria-hidden="true">♧</span> Updates {unread > 0 && <b>{unread > 99 ? '99+' : unread}</b>}
      </button>
    </div>
    {open && <div className="customer-notification-list">
      <div className="customer-notification-list-head"><strong>Recent updates</strong><div><small>{lastChecked ? `Checked ${new Date(lastChecked).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Checking updates…'}</small><button type="button" onClick={() => void refresh()} disabled={checking}>{checking ? 'Checking…' : 'Refresh'}</button>{unread > 0 && <button type="button" onClick={markAllRead}>Mark all read</button>}</div></div>
      {notices.length === 0 ? <div className="customer-notification-empty"><span>✓</span><b>You’re all caught up</b><p>We’ll show an update here when a service booking changes status.</p></div> :
        notices.map(item => <article key={item.id} className={`customer-notification-item ${item.read ? 'is-read' : 'is-unread'}`}>
          <span className="customer-notification-dot" aria-hidden="true" />
          <div><b>{item.title}</b><p>{item.message}</p><small>{item.referenceId} · {new Date(item.createdAt).toLocaleString()}</small></div>
          {!item.read && <button type="button" aria-label={`Mark ${item.referenceId} notification as read`} onClick={() => markRead(item.id)}>Mark read</button>}
        </article>)}
    </div>}
  </section>
}
