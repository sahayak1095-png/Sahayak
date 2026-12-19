import { useCallback, useEffect, useState } from 'react'
import { adminNotificationsAPI, type AdminNotification } from '../services/api'

const destination: Record<string, string> = {
  BuyerEnquiry: 'buyer-enquiries',
  UserRegistration: 'users',
  EventEnquiry: 'event-enquiries',
  ResortEnquiry: 'resort-enquiries',
  ResortBooking: 'resort-payments',
  PropertyEnquiry: 'properties',
  PropertyVisit: 'properties',
  ServiceRequest: 'requests'
}

interface Props { onOpenRecord?: (section: string, notification: AdminNotification) => void }

export default function AdminNotificationsPanel({ onOpenRecord }: Props) {
  const [items, setItems] = useState<AdminNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const result = await adminNotificationsAPI.get()
      setItems(result.items)
      setUnreadCount(result.unreadCount)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load notifications.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 20000); return () => window.clearInterval(timer) }, [load])

  const markRead = async (item: AdminNotification) => {
    if (!item.isRead) {
      await adminNotificationsAPI.markRead(item.id)
      setItems(rows => rows.map(row => row.id === item.id ? { ...row, isRead: true } : row))
      setUnreadCount(count => Math.max(0, count - 1))
    }
    const section = destination[item.type]
    if (section) onOpenRecord?.(section, item)
  }

  return <section className="dashboard-panel admin-accounts-panel">
    <div className="dashboard-panel-heading">
      <div><h3>Admin notifications <span className="admin-table-tag">{unreadCount} unread</span></h3><p>Important customer actions and records that need your attention.</p></div>
      <div className="admin-account-controls">
        <button type="button" className="new-btn new-btn-secondary" onClick={() => void load()}>Refresh</button>
        <button type="button" className="new-btn new-btn-secondary" disabled={!unreadCount} onClick={async () => { await adminNotificationsAPI.markAllRead(); setItems(rows => rows.map(row => ({ ...row, isRead: true }))); setUnreadCount(0) }}>Mark all read</button>
      </div>
    </div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {loading ? <p className="dashboard-empty">Loading notifications…</p> : items.length ? <div className="admin-activity-list">
      {items.map(item => <button type="button" className="admin-activity-item admin-notification-item" key={item.id} onClick={() => void markRead(item)}>
        <span className="admin-activity-dot" />
        <div><b>{item.title} {!item.isRead && <span className="admin-table-tag">New</span>}</b><p>{item.message}</p><small>{item.referenceId || item.type} · {new Date(item.createdAt).toLocaleString('en-IN')}</small></div>
        <span aria-hidden="true">›</span>
      </button>)}
    </div> : <div className="dashboard-empty">No notifications yet. Important customer actions will appear here.</div>}
  </section>
}
